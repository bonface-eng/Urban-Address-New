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
          onSubmit={onSubmit}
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

            {/* Heading */}
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">Staff Sign In</h1>

            {/* Subtitle */}
            <p className="mt-1 text-sm text-zinc-500">
              Use your existing Urban Auto Express account.
            </p>

            {/* Form fields */}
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