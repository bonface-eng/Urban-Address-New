'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle2, Clock, Eye, EyeOff, ShieldAlert, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { DEPARTMENT_OPTIONS } from '@/lib/business-config';
import { SIGNUP_ROLE_OPTIONS } from '@/lib/feature-access';

type ExistingStatus = {
  approval_status?: string | null;
  requested_role?: string | null;
  requested_units?: string[] | null;
  role?: string | null;
};

export default function StaffSignupPage() {
  const supabase = getSupabaseBrowserClient();
  const [sessionReady, setSessionReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [existingStatus, setExistingStatus] = useState<ExistingStatus | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Phase 3: Staff access request fields
  const [requestStaffAccess, setRequestStaffAccess] = useState(false);
  const [requestedRole, setRequestedRole] = useState<string>('ATTENDANT');
  const [requestedUnits, setRequestedUnits] = useState<string[]>(['CARWASH']);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const session = data.session;
        setHasSession(Boolean(session));
        if (session?.user) {
          if (session.user.email) setEmail(session.user.email);
          const { data: profile } = await supabase
            .from('profiles')
            .select('approval_status, requested_role, requested_units, role')
            .eq('id', session.user.id)
            .maybeSingle();
          if (active && profile) {
            setExistingStatus(profile as ExistingStatus);
            if (profile.approval_status === 'pending') {
              setMessage('Your staff access request is pending administrator approval.');
            }
          }
        }
        setSessionReady(true);
      })
      .catch(() => {
        if (active) setSessionReady(true);
      });
    return () => {
      active = false;
    };
  }, [supabase]);

  const selectedRoleMeta = useMemo(
    () => SIGNUP_ROLE_OPTIONS.find((r) => r.value === requestedRole),
    [requestedRole]
  );

  const passwordScore = useMemo(() => {
    let s = 0;
    if (password.length >= 8) s += 1;
    if (/[A-Z]/.test(password)) s += 1;
    if (/[0-9]/.test(password)) s += 1;
    if (/[^A-Za-z0-9]/.test(password)) s += 1;
    return s;
  }, [password]);

  function toggleUnit(unit: string) {
    setRequestedUnits((current) =>
      current.includes(unit) ? current.filter((item) => item !== unit) : [...current, unit]
    );
  }

  function onRoleChange(nextRole: string) {
    setRequestedRole(nextRole);
    if (nextRole === 'CASHIER_CARWASH' && !requestedUnits.includes('CARWASH')) {
      setRequestedUnits((prev) => [...prev, 'CARWASH']);
    }
  }

  async function handleGoogleSignup() {
    setError(null);
    setGoogleLoading(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback?next=/signup`,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setGoogleLoading(false);
    }
  }

  async function submitAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setMessage(null);

    if (password.length < 8) {
      return setError('Use a password with at least 8 characters.');
    }
    if (password !== confirmPassword) {
      return setError('The passwords do not match.');
    }
    if (requestStaffAccess && requestedRole !== 'CLIENT' && requestedUnits.length === 0) {
      return setError('Select at least one department (Lounge, Store, or Carwash).');
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneNumber: phone.trim(),
          email: email.trim(),
          password,
          confirmPassword,
          requestStaffAccess,
          requestedRole: requestStaffAccess ? requestedRole : 'CLIENT',
          requestedUnits: requestStaffAccess ? requestedUnits : [],
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Unable to create account.');
      }

      if (payload.hasSession) {
        setHasSession(true);
        if (payload.approvalStatus === 'pending' || payload.approvalStatus === 'already_pending') {
          setExistingStatus({
            approval_status: 'pending',
            requested_role: payload.requestedRole,
            requested_units: payload.requestedUnits,
          });
        }
      }
      setMessage(payload.message || 'Account created successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function submitExistingStaffRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setMessage(null);

    if (existingStatus?.approval_status === 'pending') {
      return setError('You already have a pending staff access request awaiting administrator approval.');
    }
    if (requestedRole !== 'CLIENT' && requestedUnits.length === 0) {
      return setError('Select at least one department (Lounge, Store, or Carwash).');
    }

    setLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Sign in before submitting a staff access request.');
      const dbRole = selectedRoleMeta?.dbRole || 'ATTENDANT';
      const unitsToSend =
        requestedRole === 'CASHIER_CARWASH' && !requestedUnits.includes('CARWASH')
          ? [...requestedUnits, 'CARWASH']
          : requestedUnits;

      const { error: requestError } = await supabase.rpc('request_staff_access', {
        requested_role: dbRole,
        requested_units: unitsToSend,
      });
      if (requestError) throw requestError;

      setExistingStatus({
        approval_status: 'pending',
        requested_role: dbRole,
        requested_units: unitsToSend,
      });
      setMessage(
        'Your staff access request has been submitted. Your account remains without elevated privileges until approved by an administrator.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit the staff access request.');
    } finally {
      setLoading(false);
    }
  }

  if (!sessionReady) {
    return (
      <main className="auth-page">
        <div className="auth-card auth-loading">Loading account…</div>
      </main>
    );
  }

  const isPending = existingStatus?.approval_status === 'pending';
  const isApproved = ['approved', 'legacy'].includes(String(existingStatus?.approval_status || '').toLowerCase());

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="signup-title">
        <div className="auth-brand">
          <Image src="/assets/logo.png" alt="Urban Auto Express" width={200} height={76} priority className="auth-logo" />
          <p className="auth-eyebrow">Urban Auto Express</p>
          <h1 id="signup-title" className="auth-heading">Create Account</h1>
          <p className="auth-description">
            {hasSession
              ? 'Manage your staff role and department access request below.'
              : 'Register a new account and optionally request staff access for administrator approval.'}
          </p>
        </div>

        {hasSession ? (
          <div className="space-y-4">
            {isPending && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-bold">Approval Status: Pending Review</p>
                    <p className="mt-0.5">
                      Requested Role: <strong>{existingStatus?.requested_role || '—'}</strong> · Departments:{' '}
                      <strong>{(existingStatus?.requested_units || []).join(', ') || '—'}</strong>
                    </p>
                    <p className="mt-1 text-amber-800">
                      Staff tools and POS access remain locked until an authorised administrator approves this request.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {isApproved && existingStatus?.role && existingStatus.role !== 'CLIENT' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-bold">Staff Access Approved</p>
                    <p className="mt-0.5">Assigned role: <strong>{existingStatus.role}</strong></p>
                    <Link href="/dashboard" className="mt-2 inline-block font-bold text-emerald-700 underline">
                      Go to Dashboard →
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {!isPending && (
              <form onSubmit={submitExistingStaffRequest} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="request-email">Account email</label>
                  <input id="request-email" type="email" value={email} readOnly className="opacity-75" />
                </div>

                <RoleDepartmentFields
                  requestedRole={requestedRole}
                  requestedUnits={requestedUnits}
                  onRoleChange={onRoleChange}
                  onToggleUnit={toggleUnit}
                  restricted={Boolean(selectedRoleMeta?.restricted)}
                />

                {error && <p className="auth-error" role="alert">{error}</p>}
                {message && <p className="auth-success" role="status">{message}</p>}

                <button className="auth-primary-button" type="submit" disabled={loading || requestedRole === 'CLIENT'}>
                  {loading ? 'Submitting request…' : 'Submit Staff Access Request'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <>
            <form onSubmit={submitAccount} className="auth-form">
              <div className="auth-field">
                <label htmlFor="full-name">Full name</label>
                <input
                  id="full-name"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="phone">Phone number</label>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0712345678 or +254712345678"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="signup-email">Email</label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@urban.co.ke"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="signup-password">Password</label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-900"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {password && (
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`h-1 flex-1 rounded-full ${
                          passwordScore >= step
                            ? passwordScore <= 1 ? 'bg-red-500' : passwordScore <= 2 ? 'bg-amber-500' : 'bg-emerald-500'
                            : 'bg-zinc-200'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="auth-field">
                <label htmlFor="confirm-password">Confirm password</label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                />
              </div>

              {/* Phase 3: Request staff access checkbox */}
              <div className="rounded-xl border border-zinc-300/80 bg-zinc-950 p-3.5 text-white">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    id="request-staff-access"
                    type="checkbox"
                    checked={requestStaffAccess}
                    onChange={(e) => setRequestStaffAccess(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#FF7000]"
                  />
                  <span className="text-xs font-semibold leading-5 text-white">
                    Request staff access (requires approval before POS or staff tools are available)
                  </span>
                </label>

                {requestStaffAccess && (
                  <div className="mt-3 space-y-3 border-t border-zinc-800 pt-3">
                    <RoleDepartmentFields
                      requestedRole={requestedRole}
                      requestedUnits={requestedUnits}
                      onRoleChange={onRoleChange}
                      onToggleUnit={toggleUnit}
                      restricted={Boolean(selectedRoleMeta?.restricted)}
                      dark
                    />
                  </div>
                )}
              </div>

              {error && <p className="auth-error" role="alert">{error}</p>}
              {message && <p className="auth-success" role="status">{message}</p>}

              <button className="auth-primary-button" type="submit" disabled={loading}>
                {loading
                  ? 'Creating account…'
                  : requestStaffAccess && requestedRole !== 'CLIENT'
                    ? 'Create Account & Request Staff Access'
                    : 'Create Account'}
              </button>
            </form>

            <div className="auth-divider"><span>Or continue with</span></div>
            <button
              type="button"
              onClick={handleGoogleSignup}
              disabled={googleLoading}
              className="auth-secondary-button gap-2"
            >
              <GoogleIcon />
              {googleLoading ? 'Connecting to Google…' : 'Continue with Google'}
            </button>
          </>
        )}

        <div className="auth-divider"><span>Already have an account?</span></div>
        <Link href="/login" className="auth-secondary-button">Back to Sign In</Link>
      </section>
    </main>
  );
}

function RoleDepartmentFields({
  requestedRole,
  requestedUnits,
  onRoleChange,
  onToggleUnit,
  restricted,
  dark = false,
}: {
  requestedRole: string;
  requestedUnits: string[];
  onRoleChange: (role: string) => void;
  onToggleUnit: (unit: string) => void;
  restricted: boolean;
  dark?: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="requested-role" className={`text-xs font-semibold ${dark ? 'text-zinc-200' : 'text-zinc-800'}`}>
          Requested role
        </label>
        <select
          id="requested-role"
          value={requestedRole}
          onChange={(e) => onRoleChange(e.target.value)}
          className={
            dark
              ? 'h-11 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-white outline-none focus:border-[#FF7000] focus:ring-2 focus:ring-[#FF7000]/30'
              : 'h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-[#FF7000] focus:ring-2 focus:ring-[#FF7000]/20'
          }
        >
          {SIGNUP_ROLE_OPTIONS.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
        {restricted ? (
          <p className={`flex items-start gap-1.5 text-[11px] leading-4 ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Elevated privileges ({requestedRole.replace('_', ' ')}) are never granted automatically and require explicit Super Admin approval.
          </p>
        ) : (
          <p className={`flex items-start gap-1.5 text-[11px] leading-4 ${dark ? 'text-zinc-400' : 'text-zinc-500'}`}>
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF7000]" />
            Access stays pending until reviewed and approved by an administrator.
          </p>
        )}
      </div>

      {requestedRole !== 'CLIENT' && (
        <div className="space-y-1.5">
          <p className={`text-xs font-semibold ${dark ? 'text-zinc-200' : 'text-zinc-800'}`}>
            Requested department(s)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DEPARTMENT_OPTIONS.map((dept) => {
              const checked = requestedUnits.includes(dept.value);
              return (
                <label
                  key={dept.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                    dark
                      ? checked
                        ? 'border-[#FF7000] bg-[#FF7000]/15 text-white'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'
                      : checked
                        ? 'border-[#FF7000] bg-orange-50 text-zinc-900'
                        : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleUnit(dept.value)}
                    className="h-4 w-4 rounded accent-[#FF7000]"
                  />
                  <span>{dept.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}
