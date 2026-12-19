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
    <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
      <div className="mb-8 flex flex-col items-center text-center">
        <Image src="/assets/logo.png" alt="Urban Auto Express" width={180} height={72} className="h-16 w-auto object-contain" priority />
        <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400">Business Operations Platform</p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">Staff Sign In</h1>
        <p className="mt-1 text-sm text-zinc-500">Use your existing Urban Auto Express account.</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            className="h-11 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" placeholder="name@urban.co.ke" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Password</label>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" placeholder="Enter password" />
        </div>
        {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <button type="submit" disabled={loading}
          className="flex h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60">
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
      <p className="mt-6 text-center text-[11px] text-zinc-400">Secured by Supabase authentication. Existing accounts only.</p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-4 py-10">
      <Suspense fallback={<div className="text-sm text-zinc-500">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
