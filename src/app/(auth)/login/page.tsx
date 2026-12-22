'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { friendlyError, MESSAGES } from '@/lib/messages';

type LoginMode = 'password' | 'pin';

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const requestedNext = search.get('next') || '/dashboard';
  const next = requestedNext.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/dashboard';

  const [mode, setMode] = useState<LoginMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pinEmail, setPinEmail] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    search.get('error') === 'oauth_callback_failed'
      ? 'Google sign-in could not be completed. Please try again.'
      : null
  );

  async function onPasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(friendlyError(err, MESSAGES.wrongLogin, 'LOGIN_PASSWORD'));
    } finally {
      setLoading(false);
    }
  }

  async function onPinSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    if (!/^\d{4,6}$/.test(pin.trim())) {
      setError('Enter your 4 to 6 digit staff PIN.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/staff/pin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: pinEmail.trim(), pin: pin.trim() }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'PIN sign-in failed.');
      }
      router.replace(payload.redirectTo || next);
      router.refresh();
    } catch (err) {
      setError(friendlyError(err, MESSAGES.pinInvalid, 'LOGIN_PIN'));
      setPin('');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setGoogleLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(friendlyError(err, MESSAGES.googleSignInUnavailable, 'LOGIN_GOOGLE'));
      setGoogleLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand">
          <Image src="/assets/logo.png" alt="Urban Auto Express" width={200} height={76} priority className="auth-logo" />
          <p className="auth-eyebrow">Business Operations Platform</p>
          <h1 id="login-title" className="auth-heading">Staff Sign In</h1>
          <p className="auth-description">
            Sign in with your account credentials, Google, or configured quick staff PIN.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-accent/40 bg-secondary p-1">
          <button
            type="button"
            onClick={() => { setMode('password'); setError(null); }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
              mode === 'password' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-primary'
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> Email
          </button>
          <button
            type="button"
            onClick={() => { setMode('pin'); setError(null); }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
              mode === 'pin' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-primary'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" /> Staff PIN
          </button>
        </div>

        {mode === 'password' ? (
          <form onSubmit={onPasswordSubmit} className="auth-form">
            <div className="auth-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@urban.co.ke"
              />
            </div>
            <div className="auth-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="auth-primary-button" type="submit" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={onPinSubmit} className="auth-form">
            <div className="rounded-xl border border-border bg-muted px-3 py-2.5 text-[11px] leading-4 text-muted-foreground">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  PINs are verified securely on the backend with rate-limiting and temporary lockout after repeated failed attempts.
                </span>
              </div>
            </div>
            <div className="auth-field">
              <label htmlFor="pin-email">Staff Email</label>
              <input
                id="pin-email"
                type="email"
                required
                autoComplete="username"
                value={pinEmail}
                onChange={(e) => setPinEmail(e.target.value)}
                placeholder="name@urban.co.ke"
              />
            </div>
            <div className="auth-field">
              <label htmlFor="staff-pin">Staff PIN (4–6 digits)</label>
              <input
                id="staff-pin"
                type="password"
                inputMode="numeric"
                pattern="\d{4,6}"
                maxLength={6}
                required
                autoComplete="one-time-code"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••"
                className="text-center font-mono text-lg tracking-[0.5em]"
              />
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="auth-primary-button" type="submit" disabled={loading}>
              {loading ? 'Verifying PIN…' : 'Sign In with PIN'}
            </button>
          </form>
        )}

        <div className="auth-divider"><span>Or continue with</span></div>
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={googleLoading}
          className="auth-secondary-button gap-2"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          {googleLoading ? 'Connecting to Google…' : 'Continue with Google'}
        </button>

        <div className="auth-divider"><span>New staff member?</span></div>
        <Link href="/signup" className="auth-secondary-button">Create a staff account</Link>
        <p className="mt-4 text-center text-[11px] text-muted-foreground">Your sign-in is protected and secure.</p>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="auth-page"><div className="auth-card auth-loading">Loading sign in…</div></main>}>
      <LoginForm />
    </Suspense>
  );
}
