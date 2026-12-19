'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const ROLES = [
  { value: 'MANAGER', label: 'Branch Manager' },
  { value: 'SUPERVISOR', label: 'Shift Supervisor' },
  { value: 'CASHIER', label: 'Cashier' },
  { value: 'STOREKEEPER', label: 'Storekeeper' },
  { value: 'ATTENDANT', label: 'Service Attendant' },
  { value: 'KITCHEN', label: 'Kitchen / Barista' },
  { value: 'ADMIN', label: 'Administrator' },
] as const;
const UNITS = [
  { value: 'LOUNGE', label: 'Lounge' },
  { value: 'STORE', label: 'Retail Store' },
  { value: 'CARWASH', label: 'Car Wash' },
] as const;

export default function StaffSignupPage() {
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();
  const [sessionReady, setSessionReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<string>('ATTENDANT');
  const [units, setUnits] = useState<string[]>(['CARWASH']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setHasSession(Boolean(data.session));
      if (data.session?.user.email) setEmail(data.session.user.email);
      setSessionReady(true);
    }).catch(() => { if (active) setSessionReady(true); });
    return () => { active = false; };
  }, [supabase]);

  function toggleUnit(unit: string) {
    setUnits(current => current.includes(unit) ? current.filter(item => item !== unit) : [...current, unit]);
  }

  async function submitAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setMessage(null);
    if (password.length < 8) return setError('Use a password with at least 8 characters.');
    if (password !== confirmPassword) return setError('The passwords do not match.');
    setLoading(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim(), phone_number: phone.trim() || null } },
      });
      if (signUpError) throw signUpError;
      if (data.session) {
        setHasSession(true);
        setMessage('Your account has been created. Complete the staff access request below.');
      } else {
        setMessage('Your account request has been created. Check your email to confirm your address, then sign in and return here to submit your staff role and department request. Staff access remains unavailable until an administrator approves it.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create the account. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function submitStaffRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setMessage(null);
    if (units.length === 0) return setError('Select at least one business unit.');
    setLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('Sign in to your new account before requesting staff access.');
      const { error: requestError } = await supabase.rpc('request_staff_access', {
        requested_role: role,
        requested_units: units,
      });
      if (requestError) throw requestError;
      setMessage('Your staff access request has been submitted successfully. Your account will remain without staff privileges until the administrator reviews and approves your request.');
      setRole('ATTENDANT');
      setUnits(['CARWASH']);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit the staff access request.');
    } finally {
      setLoading(false);
    }
  }

  if (!sessionReady) return <main className="auth-page"><div className="auth-card auth-loading">Loading account…</div></main>;

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="signup-title">
        <div className="auth-brand">
          <Image src="/assets/logo.png" alt="Urban Auto Express" width={220} height={88} priority className="auth-logo" />
          <p className="auth-eyebrow">Business Operations Platform</p>
          <h1 id="signup-title" className="auth-heading">Create a Staff Account</h1>
          <p className="auth-description">
            {hasSession ? 'Choose the role and business units you want to work in. An administrator must approve the request before staff access is granted.' : 'Create your account, verify your email if prompted, then submit a staff access request for administrator approval.'}
          </p>
        </div>

        {hasSession ? (
          <form onSubmit={submitStaffRequest} className="auth-form">
            <div className="auth-field">
              <label htmlFor="request-email">Account email</label>
              <input id="request-email" type="email" value={email} readOnly />
            </div>
            <div className="auth-field">
              <label htmlFor="requested-role">Requested staff role</label>
              <select id="requested-role" value={role} onChange={e => setRole(e.target.value)}>
                {ROLES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>
            <div className="auth-field">
              <label>Requested business units</label>
              <div className="auth-unit-list">
                {UNITS.map(item => (
                  <label className="auth-unit-option" key={item.value}>
                    <input type="checkbox" checked={units.includes(item.value)} onChange={() => toggleUnit(item.value)} />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            {message && <p className="auth-success" role="status">{message}</p>}
            <button className="auth-primary-button" type="submit" disabled={loading}>
              {loading ? 'Submitting request…' : 'Submit for Admin Approval'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitAccount} className="auth-form">
            <div className="auth-field">
              <label htmlFor="full-name">Full name</label>
              <input id="full-name" required autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Enter your full name" />
            </div>
            <div className="auth-field">
              <label htmlFor="phone">Phone number (optional)</label>
              <input id="phone" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter phone number" />
            </div>
            <div className="auth-field">
              <label htmlFor="signup-email">Email</label>
              <input id="signup-email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@urban.co.ke" />
            </div>
            <div className="auth-field">
              <label htmlFor="signup-password">Password</label>
              <input id="signup-password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" />
            </div>
            <div className="auth-field">
              <label htmlFor="confirm-password">Confirm password</label>
              <input id="confirm-password" type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Re-enter your password" />
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            {message && <p className="auth-success" role="status">{message}</p>}
            <button className="auth-primary-button" type="submit" disabled={loading}>
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
            <p className="auth-footnote">Creating an account does not grant staff permissions. Staff access is requested separately and requires administrator approval.</p>
          </form>
        )}

        <div className="auth-divider"><span>Already have an account?</span></div>
        <Link href="/login" className="auth-secondary-button" onClick={() => { if (hasSession) router.push('/dashboard'); }}>Back to Sign In</Link>
      </section>
    </main>
  );
}
