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
      setLoading(false);
    } catch (err: any) {
      setError(err?.message || 'Unable to submit request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Background image: right column, fill */}
      <Image
        src="/assets/Sign in and Sign Up hero.jpeg"
        alt=""
        fill
        priority
        objectFit="cover"
        objectPosition="center 55%"
        sizes="(min-width:1024px) 66vw, 100vw"
      />

      <main className="grid min-h-dvh w-full lg:grid-cols-[minmax(420px,34%)_1fr] no-scrollbars">
        {/* LEFT PANEL: sign-in */}
        <aside className="bg-white overflow-hidden flex min-h-dvh flex-col">
          <div className="relative p-4 md:p-6 flex-1">
            {/* Card inside left panel */}
            <div
              className="relative rounded-2xl border border-slate-200 bg-white shadow-sm p-6 md:p-8 max-w-[460px] w-full mx--auto flex flex-col items-start gap-6"
            >
              {/* Logo */}
              <Image
                src="/assets/logo.png"
                alt="Urban Auto Express"
                width={200}
                height={80}
                className="h-20 w-auto object-contain mb-8"
              />

              {/* Uppercase label */}
              <p className="text-[12px] font-bold uppercase tracking-wider text-zinc-400">
                Business Operations Platform
              </p>

              {/* Heading */}
              <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Staff Sign In</h1>

              {/* Subtitle */}
              <p className="text-sm text-zinc-500 mb-8">
                Use your existing Urban Auto Express account.
              </p>

              {/* Form fields */}
              <div className="flex flex-col gap-4 w-full">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className="w-full rounded-md border border-zinc-300 bg-white/90 px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-name@urban.co.ke min-w-0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-700">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full rounded-md border border-zinc-300 bg-white/90 px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter password min-w-0"
                  />
                </div>

                {/* Error */}
                {error && (
                  <div
                    role="alert"
                    className="mt-2 rounded-md border border-red-500 bg-red-100 px-4 py-2 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                {/* Sign In button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-md bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:pointer-events-none"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            </div>

            {/* Staff account button - below form */}
            {showRequest ? null : (
              <button
                type="button"
                onClick={() => setShowRequest(true)}
                className="w-full rounded-md border border-zinc-300 py-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 mb-4"
              >
                Create a staff account
              </button>
            )}

            {/* Request form - shown when showRequest is true */}
            {showRequest ? (
              <div className="space-y-4">
                <p className="text-sm text-zinc-500 mb-4">
                  Submit your request and an administrator will approve your account.
                </p>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700">Full Name</label>
                  <input
                    type="text"
                    name="name"
                    required
                    className="w-full rounded-md border border-zinc-300 bg-white/90 px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter full name min-w-0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-700">Phone Number (optional)</label>
                  <input
                    type="tel"
                    name="phone"
                    className="w-full rounded-md border border-zinc-300 bg-white/90 px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter phone min-w-0"
                    aria-describedby="phone-help"
                  />
                  <p className="mt-1 text-xs text-zinc-400" id="phone-help">
                    Phone number is optional. Used for contact if admin needs to follow up.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-700">Email</label>
                  <input
                    type="email"
                    name="requestEmail"
                    required
                    className="w-full rounded-md border border-zinc-300 bg-white/90 px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-name@urban.co.ke min-w-0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-700">Password</label>
                  <input
                    type="password"
                    name="password"
                    required
                    className="w-full rounded-md border border-zinc-300 bg-white/90 px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Enter password min-w-0"
                  />
                  <p className="mt-1 text-xs text-zinc-400">
                    At least 8 characters.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-700">Confirm Password</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    required
                    className="w-full rounded-md border border-zinc-300 bg-white/90 px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder-Confirm password min-w-0"
                  />
                  <p className="mt-1 text-xs text-zinc-400">
                    Passwords must match.
                  </p>
                </div>

                {/* Error */}
                {error && (
                  <div
                    role="alert"
                    className="mt-2 rounded-md border border-red-500 bg-red-100 px-4 py-2 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                {/* Buttons */}
                <div className="flex flex-col sm:flex-row gap-2 w-full">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 rounded-md bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:pointer-events-none"
                  >
                    {loading ? 'Submitting...' : 'Request Account'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRequest(false)}
                    className="flex-1 rounded-border border-2 border-zinc-300 px-4 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                  >
                    Back to sign in
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </aside>

        {/* RIGHT PANEL: photo */}
        <div className="lg:col-span-2 relative flex min-h-dvh overflow-hidden">
          <Image
            src="/assets/Sign in and Sign Up hero.jpeg"
            alt=""
            fill
            priority
            objectFit="cover"
            objectPosition="center 55%"
            style={{ objectPosition: 'center 55%' }}
          />
        </div>
      </main>
    </>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh w-full lg:grid-cols-[minmax(420px,34%)_1fr] no-scrollbars">
      <Suspense fallback={<div className="text-sm text-zinc-500">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}