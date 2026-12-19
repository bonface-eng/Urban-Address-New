'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get('next') || '/dashboard';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRequest, setShowRequest] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      router.push(next);
      router.refresh();
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const target = e.target as HTMLFormElement;
    const name = (target.elements.namedItem('name') as HTMLInputElement).value.trim();
    const phone = (target.elements.namedItem('phone') as HTMLInputElement).value.trim();
    const requestEmail = (target.elements.namedItem('requestEmail') as HTMLInputElement).value.trim();
    const password = (target.elements.namedItem('password') as HTMLInputElement).value.trim();
    const confirmPassword = (target.elements.namedItem('confirmPassword') as HTMLInputElement).value.trim();

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      setLoading(false);
      return;
    }

    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signUp({
        email: requestEmail,
        password,
        options: {
          data: {
            full_name: name,
            phone_number: phone || undefined,
            approval_status: 'pending' as const,
            role: 'attendant' as const,
          },
        },
      });
      if (error) throw error;
      // Do NOT sign the user in; show success state
      setLoading(false);
      // Keep showRequest true so the form stays in request mode
      // with a success message
    } catch (err: any) {
      setError(err?.message || 'Unable to submit request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Background image: full-viewport, decorative, prefetched */}
      <Image
        src="/assets/Sign in and Sign Up hero.jpeg"
        alt=""
        fill
        priority
        objectFit="cover"
        objectPosition="center 45%"
        sizes="100vw"
      />

      <main className="relative min-h-dvh w-full overflow-hidden bg-background">
        <form
          onSubmit={(e) => showRequest ? handleRequestSubmit(e) : onSubmit(e)}
          className="relative w-full max-w-md w-100 gap-4 p-4 flex min-h-dvh items-center justify-center"
        >
          {/* Frosted card */}
          <div
            className="relative flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/40 bg-white/80 backdrop-blur-md shadow-2xl p-6 md:p-8 max-w-md w-full bg-white/95"
            style={{
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
            }}
          >
            {/* Logo */}
            <Image
              src="/assets/logo.png"
              alt="Urban Auto Express"
              width={180}
              height={72}
              className="h-16 w-auto object-contain"
            />

            {/* Uppercase label */}
            <p className="mt-2 text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400">
              Business Operations Platform
            </p>

            {/* Heading - switches based on view */}
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
              {showRequest ? 'Request Staff Account' : 'Staff Sign In'}
            </h1>

            {/* Subtitle - switches based on view */}
            <p className="mt-1 text-sm text-zinc-500">
              {showRequest
                ? 'Submit your request and an administrator will approve your account.'
                : 'Use your existing Urban Auto Express account.'}
            </p>

            {/* Form fields - switch based on view */}
            {showRequest ? (
              <div className="flex flex-col gap-4 w-full">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Full Name</label>
                  <input
                    type="text"
                    name="name"
                    required
                    className="h-12 rounded-md border border-zinc-300 bg-white/90 px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter full name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Phone Number (optional)</label>
                  <input
                    type="tel"
                    name="phone"
                    className="h-12 rounded-md border border-zinc-300 bg-white/90 px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter phone"
                    aria-describedby="phone-help"
                  />
                  <p className="mt-1 text-xs text-zinc-400" id="phone-help">
                    Phone number is optional. Used for contact if admin needs to follow up.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Email</label>
                  <input
                    type="email"
                    name="requestEmail"
                    required
                    className="h-12 rounded-md border border-zinc-300 bg-white/90 px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-name@urban.co.ke"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Password</label>
                  <input
                    type="password"
                    name="password"
                    required
                    className="h-12 rounded-md border border-zinc-300 bg-white/90 px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter password"
                  />
                  <p className="mt-1 text-xs text-zinc-400">
                    At least 8 characters. Use the toggle to show/hide.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Confirm Password</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    required
                    className="h-12 rounded-md border border-zinc-300 bg-white/90 px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Confirm password"
                  />
                  <p className="mt-1 text-xs text-zinc-400">
                    Passwords must match.
                  </p>
                </div>

                {/* Error */}
                {error && (
                  <div
                    role="alert"
                    className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                {/* Sign In / Request button */}
                <div className="flex flex-col sm:flex-row gap-2 w-full">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 rounded-md bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:pointer-events-none"
                  >
                    {loading ? 'Submitting...' : showRequest ? 'Request Account' : 'Sign In'}
                  </button>

                  {showRequest ? (
                    <button
                      type="button"
                      onClick={() => setShowRequest(false)}
                      className="flex-1 rounded-border border-2 border-zinc-300 px-4 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                    >
                      Back to sign in
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4 w-full">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className="h-12 rounded-md border border-zinc-300 bg-white/90 px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-name@urban.co.ke"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="h-12 rounded-md border border-zinc-300 bg-white/90 px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter password"
                  />
                </div>

                {/* Error */}
                {error && (
                  <div
                    role="alert"
                    className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                {/* Sign In button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex h-12 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:pointer-events-none"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            )}

            {/* Footer */}
            <p className="mt-4 text-center text-[11px] text-zinc-500">
              Secured by Supabase authentication. Existing accounts only.
            </p>
          </div>
        </form>
      </main>
    </>
  );
}

export default function LoginPage() {
  return (
    <main className="relative min-h-dvh w-full overflow-hidden bg-background">
      <Suspense fallback={<div className="text-sm text-zinc-500">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}