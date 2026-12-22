'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, Clock3, Delete, MapPin, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type StaffProfile = { id: string; email: string; displayName: string; role: string };

function formatRole(role: string) {
  return role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ShiftExperience({ profile }: { profile: StaffProfile }) {
  const router = useRouter();
  const search = useSearchParams();
  const [step, setStep] = useState<'welcome' | 'profiles' | 'pin'>('welcome');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const reason = search.get('reason') === 'idle' ? 'Your terminal was idle for more than 30 minutes. Verify your profile to resume.' : 'Your workspace is ready. Confirm your staff profile to begin.';
  const dateLabel = clock.toLocaleDateString('en-KE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const timeLabel = clock.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });

  function appendDigit(digit: string) {
    setError('');
    setPin((value) => value.length < 6 ? value + digit : value);
  }

  async function verifyPin() {
    if (!/^\d{4,6}$/.test(pin)) {
      setError('Enter your 4 to 6 digit staff PIN.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/staff/pin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: profile.email, pin }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'PIN verification failed. Please try again.');
      router.replace(payload.redirectTo || '/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN verification failed. Please try again.');
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  async function addAnotherAccount() {
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.replace('/login');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shift-auth-page relative flex min-h-[100dvh] w-full overflow-x-hidden bg-[#101311] text-white">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/assets/landing/hero3.png')" }} aria-hidden="true" />
      <div className="absolute inset-0 bg-[#080b0a]/70" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-br from-black/45 via-transparent to-black/70" aria-hidden="true" />

      <div className="shift-auth-content relative z-10 flex min-h-[100dvh] w-full flex-col px-4 py-3 sm:px-8 sm:py-4 lg:px-14">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-black/35 p-2.5 backdrop-blur-xl">
            <Image src="/assets/logo.png" alt="Urban Auto Express" width={188} height={64} priority className="h-10 w-auto rounded-md object-contain" />
            <span className="hidden border-l border-white/25 pl-3 text-[10px] font-bold uppercase tracking-[0.24em] text-white/70 sm:block">Staff point of sale</span>
          </div>
          <div className="hidden items-center gap-3 sm:flex">
            <button onClick={() => router.push('/')} className="border border-white/25 bg-black/30 px-5 py-3 text-[10px] font-black uppercase tracking-[0.18em] transition hover:border-[#ff6a00] hover:text-[#ff8a36]">
              <span className="inline-flex items-center gap-2"><ArrowLeft size={14} /> Back to home</span>
            </button>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/75"><span className="mr-2 text-[#ff6a00]">●</span>Ready for staff</span>
          </div>
        </header>

        {step === 'welcome' && (
          <section className="flex min-h-0 flex-1 flex-col justify-center gap-4 py-3 lg:px-10">
            <div className="max-w-2xl">
              <p className="mb-2 text-[10px] font-black uppercase tracking-[0.32em] text-[#ff7622]">The Urban Address experience</p>
              <h1 className="max-w-xl text-5xl font-black leading-[0.98] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
                Make every<br /><span className="text-[#ff6a00]">moment matter.</span>
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-white/75 sm:text-base">The details you take care of today become the experience people remember tomorrow.</p>
              <p className="mt-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/60"><MapPin size={14} className="text-[#ff7622]" /> Location permission status is managed by your device</p>
              <p className="mt-3 max-w-md text-xs text-white/55">{reason}</p>
              <button onClick={() => setStep('profiles')} className="mt-4 inline-flex min-h-12 items-center gap-5 border border-[#ff7622] bg-[#ff6a00]/10 px-7 text-[11px] font-black uppercase tracking-[0.16em] transition hover:bg-[#ff6a00]">
                Begin your shift <ArrowRight size={17} />
              </button>
            </div>
            <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/55">{dateLabel}</p>
                <p className="mt-2 font-mono text-5xl font-semibold tracking-tight sm:text-6xl">{timeLabel.slice(0, 5)}</p>
                <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">Need assistance?</p>
              </div>
              <div className="max-w-sm text-left sm:text-right">
                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#ff7622]">A thought for today</p>
                <p className="mt-3 text-lg text-white/75">The smallest details</p>
                <p className="text-3xl font-black leading-tight tracking-tight"><span className="text-[#ff7622]">create the</span><br />biggest impressions.</p>
                <p className="mt-3 text-[10px] text-white/45">Make every interaction count.</p>
              </div>
            </div>
          </section>
        )}

        {step === 'profiles' && (
          <section className="flex min-h-0 flex-1 flex-col items-center justify-center py-3 text-center">
            <div className="rounded-[2rem] bg-white px-7 py-4 shadow-2xl">
              <Image src="/assets/logo.png" alt="Urban Auto Express" width={220} height={76} className="h-14 w-auto object-contain" />
            </div>
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.4em] text-[#ff7622]">Switch account</p>
            <h1 className="mt-3 text-3xl font-black uppercase tracking-tight sm:text-4xl">Select your profile.</h1>
            <div className="mt-5 grid w-full max-w-3xl gap-4 md:grid-cols-2">
              <button onClick={() => { setPin(''); setError(''); setStep('pin'); }} className="flex min-h-28 items-center gap-4 rounded-[1.6rem] border border-white/15 bg-black/65 p-5 text-left shadow-xl backdrop-blur-xl transition hover:border-[#ff7622] hover:bg-black/80">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white p-2"><Image src="/assets/landing/logo.png" alt="" width={56} height={56} className="h-full w-full object-contain" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-black uppercase">{profile.displayName}</span>
                  <span className="mt-2 inline-flex rounded-full bg-white/10 px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-white/70">{formatRole(profile.role)}</span>
                  <span className="mt-1 block truncate text-[10px] text-white/45">{profile.email}</span>
                </span>
                <ArrowRight size={18} className="shrink-0 text-white/50" />
              </button>
              <button disabled={busy} onClick={addAnotherAccount} className="flex min-h-28 items-center justify-center rounded-[1.6rem] border border-white/10 bg-white/15 px-5 text-xs font-black uppercase tracking-[0.12em] backdrop-blur-xl transition hover:border-[#ff7622] hover:bg-white/20 disabled:opacity-50">
                {busy ? 'Switching account…' : 'Add new account'}
              </button>
            </div>
            <button onClick={() => setStep('welcome')} className="mt-4 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/55 hover:text-white"><ArrowLeft size={13} /> Back</button>
          </section>
        )}

        {step === 'pin' && (
          <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 py-3 lg:flex-row lg:gap-10">
            <div className="w-full max-w-xl">
              <div className="inline-flex items-center gap-4 rounded-[2rem] border border-white/10 bg-black/65 p-4 pr-7 backdrop-blur-xl">
                <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white p-2"><Image src="/assets/landing/logo.png" alt="" width={68} height={68} className="h-full w-full object-contain" /></span>
                <span>
                  <span className="block text-[10px] font-black uppercase tracking-[0.3em] text-[#ff7622]">Selected staff account</span>
                  <span className="mt-2 block text-xl font-black uppercase sm:text-2xl">{profile.displayName}</span>
                  <span className="mt-1 inline-flex rounded-full bg-white/15 px-3 py-1 text-[9px] font-bold uppercase">{formatRole(profile.role)}</span>
                </span>
              </div>
              <h1 className="mt-4 text-5xl font-black uppercase leading-[0.98] tracking-[-0.06em] sm:text-7xl lg:text-8xl">Enter your<br />PIN.</h1>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">Secure staff access</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button onClick={() => setStep('profiles')} className="border border-white/20 bg-white/10 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white/65 hover:bg-white/15">Switch account</button>
                <button onClick={addAnotherAccount} disabled={busy} className="border border-[#ff7622]/60 bg-[#ff6a00]/10 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[#ff7622] hover:bg-[#ff6a00]/20">Use password for full access</button>
              </div>
            </div>
            <div className="w-full max-w-[330px] rounded-[2rem] border border-white/10 bg-[#17191b]/90 p-4 sm:p-5 shadow-2xl backdrop-blur-2xl">
              <div className="mb-4 flex justify-center gap-3" aria-label={pin.length + ' PIN digits entered'}>
                {[0, 1, 2, 3].map((index) => <span key={index} className={`h-3 w-3 rounded-full border border-white/30 ${pin.length > index ? 'bg-[#ff7622] ring-2 ring-[#ff7622]/30' : 'bg-transparent'}`} />)}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {['1','2','3','4','5','6','7','8','9','','0','back'].map((key, index) => (
                  key === '' ? <span key={index} /> : key === 'back' ? (
                    <button key={key} type="button" aria-label="Delete last digit" onClick={() => { setPin((value) => value.slice(0, -1)); setError(''); }} className="flex h-16 items-center justify-center rounded-full border border-red-400/25 bg-red-500/10 text-red-400 transition hover:bg-red-500/20"><Delete size={22} /></button>
                  ) : (
                    <button key={key} type="button" onClick={() => appendDigit(key)} className="h-14 rounded-full border border-white/10 bg-white/[0.035] text-2xl font-semibold transition hover:border-[#ff7622]/50 hover:bg-white/10 active:scale-95">{key}</button>
                  )
                ))}
              </div>
              {error && <p role="alert" className="mt-4 text-center text-xs text-red-300">{error}</p>}
              <button onClick={verifyPin} disabled={busy || pin.length < 4} className="mt-3 min-h-11 w-full rounded-full bg-[#ff6a00] text-[11px] font-black uppercase tracking-[0.18em] text-white transition hover:bg-[#e85f00] disabled:cursor-not-allowed disabled:opacity-45">
                {busy ? 'Verifying…' : 'Verify and begin shift'}
              </button>
              <p className="mt-2 flex items-center justify-center gap-2 text-center text-[9px] text-white/40"><ShieldCheck size={12} /> PIN verification is secured and rate limited.</p>
            </div>
          </section>
        )}

        <footer className="flex shrink-0 items-center justify-between border-t border-white/10 pt-2 text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">
          <span>Urban Auto Express · Staff operations</span>
          <span className="hidden items-center gap-2 sm:flex"><Clock3 size={12} /> {timeLabel}</span>
        </footer>
      </div>
    </main>
  );
}
