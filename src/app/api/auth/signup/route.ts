import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { SIGNUP_ROLE_OPTIONS } from '@/lib/feature-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_DEPARTMENTS = new Set(['LOUNGE', 'STORE', 'CARWASH']);
const ROLE_MAP = new Map<string, string>(SIGNUP_ROLE_OPTIONS.map((r) => [r.value, r.dbRole]));

function normalizePhone(value: string): string | null {
  const compact = value.replace(/[\s().-]/g, '');
  if (!compact) return null;
  if (/^0[17]\d{8}$/.test(compact)) return `+254${compact.slice(1)}`;
  if (/^254[17]\d{8}$/.test(compact)) return `+${compact}`;
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact;
  return null;
}

/**
 * Server-side validated registration + staff access request endpoint.
 * NEVER grants elevated privileges (SUPER_ADMIN / ADMIN / staff roles) directly;
 * all staff access requests remain pending until authorised admin approval.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid registration payload.' }, { status: 400 });
    }

    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const rawPhone = String(body.phoneNumber || '').trim();
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
    const requestStaffAccess = body.requestStaffAccess === true;
    const requestedRoleInput = String(body.requestedRole || '').trim().toUpperCase();
    const rawUnits = Array.isArray(body.requestedUnits) ? body.requestedUnits : [];
    const requestedUnits = Array.from(
      new Set<string>(rawUnits.map((u: unknown) => String(u || '').trim().toUpperCase()).filter(Boolean))
    );

    if (fullName.length < 2 || fullName.length > 100) {
      return NextResponse.json({ error: 'Enter your full name (2–100 characters).', field: 'fullName' }, { status: 400 });
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Enter a valid email address.', field: 'email' }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: 'Use a password with at least 8 characters.', field: 'password' }, { status: 400 });
    }
    if (password !== confirmPassword) {
      return NextResponse.json({ error: 'Passwords do not match.', field: 'confirmPassword' }, { status: 400 });
    }

    const phoneNumber = rawPhone ? normalizePhone(rawPhone) : null;
    if (rawPhone && !phoneNumber) {
      return NextResponse.json(
        { error: 'Enter a valid phone number (e.g. 0712345678 or +254712345678).', field: 'phoneNumber' },
        { status: 400 }
      );
    }

    const isStaffRequest = requestStaffAccess && requestedRoleInput !== 'CLIENT';
    let dbRequestedRole = 'CLIENT';
    let effectiveUnits = requestedUnits;

    if (isStaffRequest) {
      if (!ROLE_MAP.has(requestedRoleInput)) {
        return NextResponse.json({ error: 'Select a valid requested role.', field: 'requestedRole' }, { status: 400 });
      }
      dbRequestedRole = ROLE_MAP.get(requestedRoleInput) || 'CLIENT';
      // CASHIER_CARWASH preserves compatibility by ensuring CARWASH unit is included.
      if (requestedRoleInput === 'CASHIER_CARWASH' && !effectiveUnits.includes('CARWASH')) {
        effectiveUnits = [...effectiveUnits, 'CARWASH'];
      }
      if (effectiveUnits.length === 0 || effectiveUnits.some((u) => !ALLOWED_DEPARTMENTS.has(u))) {
        return NextResponse.json(
          { error: 'Select at least one valid department (Lounge, Store, or Carwash).', field: 'requestedUnits' },
          { status: 400 }
        );
      }
    }

    const supabase = await createSupabaseServerClient();
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          display_name: fullName,
          phone_number: phoneNumber,
          ...(isStaffRequest
            ? {
                registration_type: 'staff_access_request',
                requested_role: dbRequestedRole,
                requested_role_label: requestedRoleInput,
                requested_units: effectiveUnits,
              }
            : {}),
        },
      },
    });

    if (signUpError) {
      const msg = signUpError.message.toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists')) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Sign in to manage or submit a staff access request.', field: 'email' },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: "We couldn't create your account right now. Please check your details and try again." }, { status: 400 });
    }

    let approvalStatus: 'none' | 'pending' | 'already_pending' = 'none';
    let requestMessage = signUpData.session
      ? 'Your account has been created and signed in.'
      : 'Account created! Please check your email to confirm your address before signing in.';

    if (isStaffRequest && signUpData.session && signUpData.user) {
      // Check existing profile approval status to avoid duplicate/conflicting requests.
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('approval_status, account_type')
        .eq('id', signUpData.user.id)
        .maybeSingle();

      if (existingProfile?.approval_status === 'pending') {
        approvalStatus = 'already_pending';
        requestMessage = 'Your staff access request is already pending administrator approval.';
      } else {
        const { error: rpcError } = await supabase.rpc('request_staff_access', {
          requested_role: dbRequestedRole,
          requested_units: effectiveUnits,
        });
        if (rpcError) {
          approvalStatus = 'pending';
          requestMessage =
            'Your account was created, but submitting the approval request failed. Sign in and return to /signup to resubmit your staff request.';
        } else {
          approvalStatus = 'pending';
          requestMessage =
            'Your staff access request has been submitted and is pending administrator approval. No elevated privileges are active yet.';
        }
      }
    } else if (isStaffRequest && !signUpData.session) {
      approvalStatus = 'pending';
      requestMessage =
        'Account created! Verify your email address, then sign in and return to /signup to confirm your staff access request. No staff privileges are granted until approved.';
    }

    return NextResponse.json({
      ok: true,
      hasSession: Boolean(signUpData.session),
      approvalStatus,
      requestedRole: isStaffRequest ? requestedRoleInput : 'CLIENT',
      requestedUnits: isStaffRequest ? effectiveUnits : [],
      message: requestMessage,
    });
  } catch (err) {
    console.error('[API_AUTH_SIGNUP_ERROR]', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Registration failed unexpectedly. Please try again.' }, { status: 500 });
  }
}
