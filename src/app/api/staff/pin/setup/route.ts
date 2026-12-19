import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { createPinCredential, isValidPinFormat, maskIdentifier } from '@/lib/pin-credentials';
import { ALL_STAFF_ROLES, isBlockedProfile } from '@/lib/feature-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Authenticated self-service PIN configuration endpoint.
 * Never stores plaintext PINs and never returns hashes to the frontend.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const pin = String(body?.pin || '').trim();
    const confirmPin = String(body?.confirmPin || '').trim();

    if (!isValidPinFormat(pin)) {
      return NextResponse.json({ error: 'PIN must be 4 to 6 numeric digits.' }, { status: 400 });
    }
    if (pin !== confirmPin) {
      return NextResponse.json({ error: 'PIN and confirmation PIN do not match.' }, { status: 400 });
    }
    if (/^(\d)\1+$/.test(pin)) {
      return NextResponse.json({ error: 'Choose a less predictable PIN (avoid repeated digits).' }, { status: 400 });
    }

    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { error: 'Quick PIN setup is unavailable right now. Please contact an administrator.' },
        { status: 503 }
      );
    }

    const supaAdmin = getSupabaseAdminClient();
    const { data: profile, error: profileError } = await supaAdmin
      .from('profiles')
      .select('id, role, status, disabled, approval_status, account_type, is_super_admin')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Staff profile could not be verified.' }, { status: 403 });
    }
    if (isBlockedProfile({ disabled: profile.disabled, status: profile.status })) {
      return NextResponse.json({ error: 'This account is suspended or disabled.' }, { status: 403 });
    }
    const role = String(profile.role || '').toUpperCase();
    const approved = profile.is_super_admin || ['approved', 'legacy'].includes(String(profile.approval_status || '').toLowerCase());
    if ((!ALL_STAFF_ROLES.has(role) && !profile.is_super_admin) || !approved) {
      return NextResponse.json({ error: 'Only approved active staff accounts can configure a PIN.' }, { status: 403 });
    }

    const credential = createPinCredential(pin);
    const { error: rpcError } = await supaAdmin.rpc('set_staff_pin_credential', {
      p_uid: user.id,
      p_salt: credential.salt,
      p_hash: credential.hash,
      p_algorithm: 'scrypt',
      p_credential_version: 2,
      p_updated_by: maskIdentifier(user.id),
    });

    if (rpcError) {
      console.error('[STAFF_PIN_SETUP_RPC]', { uid: maskIdentifier(user.id), message: rpcError.message });
      return NextResponse.json({ error: 'Could not securely save PIN credential.' }, { status: 500 });
    }

    await supaAdmin.from('audit_logs').insert({
      action: 'STAFF_PIN_UPDATED',
      user_id: user.id,
      actor_id: user.id,
      role,
      details: 'Staff member configured/updated their quick sign-in PIN.',
      severity: 'INFO',
      timestamp_ms: Date.now(),
    });

    return NextResponse.json({ ok: true, hasPin: true, message: 'Your secure staff PIN has been updated.' });
  } catch (err) {
    console.error('[STAFF_PIN_SETUP_ERROR]', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'PIN setup could not be completed.' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { error: 'Quick PIN settings are unavailable right now. Please contact an administrator.' },
        { status: 503 }
      );
    }

    const supaAdmin = getSupabaseAdminClient();
    const { error: rpcError } = await supaAdmin.rpc('clear_staff_pin_credential', { p_uid: user.id });
    if (rpcError) {
      return NextResponse.json({ error: 'Could not remove PIN credential.' }, { status: 500 });
    }

    await supaAdmin.from('audit_logs').insert({
      action: 'STAFF_PIN_CLEARED',
      user_id: user.id,
      actor_id: user.id,
      details: 'Staff member removed their quick sign-in PIN.',
      severity: 'INFO',
      timestamp_ms: Date.now(),
    });

    return NextResponse.json({ ok: true, hasPin: false, message: 'Your staff PIN has been removed.' });
  } catch (err) {
    console.error('[STAFF_PIN_CLEAR_ERROR]', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Could not remove PIN.' }, { status: 500 });
  }
}
