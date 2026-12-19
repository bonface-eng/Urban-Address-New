import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { isValidPinFormat, maskIdentifier, pinRateLimitKey, verifyPinCredential } from '@/lib/pin-credentials';
import { ALL_STAFF_ROLES, getAuthorizedHomeRoute, isBlockedProfile } from '@/lib/feature-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GENERIC_AUTH_ERROR = 'Invalid email or PIN, or account is not eligible for PIN sign-in.';

function requestIp(request: NextRequest): string {
  return (
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',').pop()?.trim() ||
    'unknown'
  ).slice(0, 80);
}

/**
 * Server-side quick Staff PIN sign-in.
 * Enforces:
 *  - Durable DB rate limiting & 10-minute lockout via consume_staff_pin_login_attempt RPC
 *  - Scrypt + timingSafeEqual verification against staff_pins (never plaintext, never client-side)
 *  - Account active, approved, and authorised staff role checks
 *  - Anti-enumeration generic error responses
 *  - Audit logging of failed & successful attempts
 *  - Valid HttpOnly Supabase Auth session established via generateLink + verifyOtp
 */
export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { error: 'Quick PIN sign-in is unavailable right now. Please sign in with your email and password.' },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    const email = String(body?.email || '').trim().toLowerCase();
    const pin = String(body?.pin || '').trim();

    if (!email || !email.includes('@') || !isValidPinFormat(pin)) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 400 });
    }

    const rateSecret = process.env.STAFF_PIN_RATE_LIMIT_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!rateSecret) {
      return NextResponse.json(
        { error: 'PIN verification is temporarily unavailable. Use email and password.' },
        { status: 503 }
      );
    }

    const supaAdmin = getSupabaseAdminClient();
    const rateKeys = [
      { key: pinRateLimitKey('email', email, rateSecret), max: 5 },
      { key: pinRateLimitKey('ip', requestIp(request), rateSecret), max: 20 },
    ];

    for (const bucket of rateKeys) {
      const { data: rateData, error: rateError } = await supaAdmin.rpc('consume_staff_pin_login_attempt', {
        p_attempt_key: bucket.key,
        p_max_attempts: bucket.max,
        p_window_seconds: 600,
      });
      if (rateError) {
        console.error('[STAFF_PIN_RATE_LIMIT_ERROR]', { message: rateError.message });
        return NextResponse.json({ error: 'PIN verification is temporarily unavailable.' }, { status: 503 });
      }
      const result = Array.isArray(rateData) ? rateData[0] : rateData;
      if (!result || result.allowed !== true) {
        const retryAfter = Math.max(1, Number(result?.retry_after_seconds || 600));
        const res = NextResponse.json(
          { error: 'Too many failed PIN attempts. Account PIN login is temporarily locked.' },
          { status: 429 }
        );
        res.headers.set('Retry-After', String(retryAfter));
        return res;
      }
    }

    const { data: profile, error: profileErr } = await supaAdmin
      .from('profiles')
      .select('id, uid, email, display_name, role, status, disabled, approval_status, assigned_units, is_super_admin')
      .eq('email', email)
      .maybeSingle();

    if (profileErr || !profile) {
      await supaAdmin.from('audit_logs').insert({
        action: 'STAFF_PIN_LOGIN_FAILED',
        details: `Failed PIN attempt for ${maskIdentifier(email)} (account ineligible or not found).`,
        severity: 'WARN',
        timestamp_ms: Date.now(),
      });
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const role = String(profile.role || '').toUpperCase();
    const isApproved =
      profile.is_super_admin || ['approved', 'legacy'].includes(String(profile.approval_status || '').toLowerCase());
    if (
      isBlockedProfile({ disabled: profile.disabled, status: profile.status }) ||
      (!ALL_STAFF_ROLES.has(role) && !profile.is_super_admin) ||
      !isApproved
    ) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 403 });
    }

    const { data: pinRow, error: pinErr } = await supaAdmin
      .from('staff_pins')
      .select('pin_salt, pin_hash')
      .eq('uid', profile.id)
      .maybeSingle();

    if (pinErr || !pinRow?.pin_salt || !pinRow?.pin_hash) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const verified = verifyPinCredential(pin, pinRow.pin_salt, pinRow.pin_hash);
    if (!verified.valid) {
      await supaAdmin.from('audit_logs').insert({
        action: 'STAFF_PIN_LOGIN_FAILED',
        user_id: profile.id,
        role,
        details: `Incorrect PIN attempt for ${maskIdentifier(profile.id)}.`,
        severity: 'WARN',
        timestamp_ms: Date.now(),
      });
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    // Clear rate-limit counters on successful verification.
    await Promise.all(
      rateKeys.map(({ key }) =>
        supaAdmin.rpc('clear_staff_pin_login_attempt', { p_attempt_key: key })
      )
    );

    const { data: linkData, error: linkError } = await supaAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: profile.email,
    });
    const tokenHash = linkData?.properties?.hashed_token;
    if (linkError || !tokenHash || linkData?.user?.id !== profile.id) {
      return NextResponse.json(
        { error: 'We signed you in, but something interrupted the session. Please use your email and password.' },
        { status: 503 }
      );
    }

    const sessionClient = await createSupabaseServerClient();
    const { data: sessionData, error: sessionError } = await sessionClient.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'magiclink',
    });

    if (sessionError || !sessionData.user || sessionData.user.id !== profile.id || !sessionData.session) {
      await sessionClient.auth.signOut().catch(() => undefined);
      return NextResponse.json(
        { error: 'We verified your PIN, but couldn\'t finish signing you in. Please use your email and password.' },
        { status: 503 }
      );
    }

    await supaAdmin.from('audit_logs').insert({
      action: 'STAFF_PIN_LOGIN_SUCCESS',
      user_id: profile.id,
      actor_id: profile.id,
      role,
      details: `${profile.display_name || 'Staff'} signed in via quick PIN.`,
      severity: 'INFO',
      timestamp_ms: Date.now(),
    });

    const redirectTo = getAuthorizedHomeRoute({
      role,
      isSuperAdmin: profile.is_super_admin,
      assignedUnits: profile.assigned_units,
    });

    return NextResponse.json({
      ok: true,
      redirectTo,
      user: {
        id: profile.id,
        displayName: profile.display_name,
        role,
      },
    });
  } catch (err) {
    console.error('[STAFF_PIN_LOGIN_ERROR]', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'PIN sign-in failed unexpectedly.' }, { status: 500 });
  }
}
