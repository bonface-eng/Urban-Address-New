'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  Trash2,
  UserCog,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { PageHeader } from '@/components/ui/page-header';

type ProfileState = {
  id: string;
  email: string;
  display_name: string;
  phone_number: string;
  address: string;
  mpesa_number: string;
  photo_url: string;
  role: string;
  assigned_units: string[];
  active_branch_id: string | null;
  branch_id: string | null;
  approval_status: string;
  status: string;
  has_pin: boolean;
};

export default function ProfileSettingsPage() {
  const supabase = getSupabaseBrowserClient();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileState | null>(null);
  const [branchName, setBranchName] = useState<string>('Not assigned');

  // Editable personal fields
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');
  const [mpesaNumber, setMpesaNumber] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password change fields
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // PIN management fields
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !active) {
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, display_name, phone_number, address, mpesa_number, photo_url, role, assigned_units, active_branch_id, branch_id, approval_status, status, has_pin')
        .eq('id', user.id)
        .maybeSingle();
      if (!active) return;
      if (error) {
        setMsg({ type: 'err', text: friendlyError(error, "We couldn't load your profile right now. Please refresh.", 'SETTINGS_LOAD') });
      } else if (data) {
        const p: ProfileState = {
          id: data.id,
          email: data.email || user.email || '',
          display_name: data.display_name || '',
          phone_number: data.phone_number || '',
          address: data.address || '',
          mpesa_number: data.mpesa_number || '',
          photo_url: data.photo_url || '',
          role: data.role || 'CLIENT',
          assigned_units: Array.isArray(data.assigned_units) ? data.assigned_units : [],
          active_branch_id: data.active_branch_id || null,
          branch_id: data.branch_id || null,
          approval_status: data.approval_status || 'legacy',
          status: data.status || 'active',
          has_pin: Boolean(data.has_pin),
        };
        setProfile(p);
        setDisplayName(p.display_name);
        setPhoneNumber(p.phone_number);
        setAddress(p.address);
        setMpesaNumber(p.mpesa_number);

        const targetBranchId = p.active_branch_id || p.branch_id;
        if (targetBranchId) {
          const { data: branch } = await supabase
            .from('branches')
            .select('name')
            .eq('id', targetBranchId)
            .maybeSingle();
          if (branch?.name && active) setBranchName(branch.name);
        }
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [supabase]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (displayName.trim().length < 2) {
      setMsg({ type: 'err', text: 'Full name must be at least 2 characters.' });
      return;
    }
    setSavingProfile(true);
    setMsg(null);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: displayName.trim(),
          phone_number: phoneNumber.trim() || null,
          address: address.trim() || null,
          mpesa_number: mpesaNumber.trim() || null,
          updated_at_ms: Date.now(),
        })
        .eq('id', profile.id);
      if (error) throw error;
      setProfile({
        ...profile,
        display_name: displayName.trim(),
        phone_number: phoneNumber.trim(),
        address: address.trim(),
        mpesa_number: mpesaNumber.trim(),
      });
      setMsg({ type: 'ok', text: 'Profile details updated successfully.' });
    } catch (err) {
      setMsg({ type: 'err', text: friendlyError(err, "We couldn't save your profile. Please try again.", 'SETTINGS_SAVE') });
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setMsg({ type: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setSavingPassword(true);
    setMsg(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setMsg({ type: 'ok', text: 'Password updated successfully.' });
    } catch (err) {
      setMsg({ type: 'err', text: friendlyError(err, "We couldn't update your password. Please try again.", 'SETTINGS_PASSWORD') });
    } finally {
      setSavingPassword(false);
    }
  }

  async function savePin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(pin)) {
      setMsg({ type: 'err', text: 'PIN must be 4 to 6 numeric digits.' });
      return;
    }
    if (pin !== confirmPin) {
      setMsg({ type: 'err', text: 'PIN and confirmation PIN do not match.' });
      return;
    }
    setSavingPin(true);
    setMsg(null);
    try {
      const res = await fetch('/api/staff/pin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, confirmPin }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'Could not configure staff PIN.');
      setProfile((p) => (p ? { ...p, has_pin: true } : p));
      setPin('');
      setConfirmPin('');
      setMsg({ type: 'ok', text: payload.message || 'Your staff PIN has been configured securely.' });
    } catch (err) {
      setMsg({ type: 'err', text: friendlyError(err, MESSAGES.pinUnavailable, 'SETTINGS_PIN_SAVE') });
    } finally {
      setSavingPin(false);
    }
  }

  async function clearPin() {
    setSavingPin(true);
    setMsg(null);
    try {
      const res = await fetch('/api/staff/pin/setup', { method: 'DELETE' });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'Could not remove staff PIN.');
      setProfile((p) => (p ? { ...p, has_pin: false } : p));
      setMsg({ type: 'ok', text: payload.message || 'Staff PIN removed.' });
    } catch (err) {
      setMsg({ type: 'err', text: friendlyError(err, "We couldn't remove your PIN right now. Please try again.", 'SETTINGS_PIN_REMOVE') });
    } finally {
      setSavingPin(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile Settings"
        description="Update personal details, inspect your protected role and department assignments, change your password, and manage your quick staff PIN."
        icon={UserCog}
        dark
      />

      {msg && (
        <div
          role={msg.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          {/* Left column: editable profile + protected assignments */}
          <div className="space-y-6">
            <form onSubmit={saveProfile} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-3 border-b border-border pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-accent/40 bg-accent/20 text-lg font-bold text-primary">
                  {(profile?.display_name || profile?.email || 'U').slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-foreground">Personal Details</h2>
                  <p className="truncate text-xs text-muted-foreground">{profile?.email}</p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-muted-foreground sm:col-span-2">
                  Full Name
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/50/20"
                  />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground">
                  Phone Number
                  <input
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="0712345678"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/50/20"
                  />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground">
                  M-Pesa Number
                  <input
                    value={mpesaNumber}
                    onChange={(e) => setMpesaNumber(e.target.value)}
                    placeholder="2547..."
                    className="mt-1.5 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/50/20"
                  />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground sm:col-span-2">
                  Address
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Town / Estate"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/50/20"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? 'Saving…' : 'Save Profile'}
              </button>
            </form>

            {/* Protected Assignments Card */}
            <div className="rounded-2xl border border-accent/40 bg-secondary p-6 text-foreground shadow-sm">
              <div className="flex items-center gap-2 border-b border-accent/40 pb-3">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Protected Account Assignments</h2>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Role, department, and branch assignments are protected and can only be modified by an authorised administrator via the Access Matrix.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-accent/40 bg-card p-3.5 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Assigned Role</p>
                  <p className="mt-1 text-sm font-bold text-primary">{profile?.role || '—'}</p>
                </div>
                <div className="rounded-xl border border-accent/40 bg-card p-3.5 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Account Status</p>
                  <p className="mt-1 text-sm font-bold capitalize text-emerald-700">
                    {profile?.status || 'active'} · {profile?.approval_status || 'legacy'}
                  </p>
                </div>
                <div className="rounded-xl border border-accent/40 bg-card p-3.5 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Departments</p>
                  <p className="mt-1 text-sm font-bold text-foreground">
                    {profile?.assigned_units?.length ? profile.assigned_units.join(', ') : 'None assigned'}
                  </p>
                </div>
                <div className="rounded-xl border border-accent/40 bg-card p-3.5 shadow-sm">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <Building2 className="h-3 w-3 text-primary" /> Assigned Branch
                  </p>
                  <p className="mt-1 text-sm font-bold text-foreground">{branchName}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: PIN management + Password */}
          <div className="space-y-6">
            <form onSubmit={savePin} className="rounded-2xl border border-accent/40 bg-secondary p-6 text-foreground shadow-sm">
              <div className="flex items-center justify-between border-b border-accent/40 pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Quick Staff PIN</h2>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${profile?.has_pin ? 'bg-emerald-100 text-emerald-700' : 'bg-card text-muted-foreground ring-1 ring-zinc-200'}`}>
                  {profile?.has_pin ? 'Configured' : 'Not Set'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Set a 4 to 6 digit numeric PIN for quick sign-in alongside your email and password. Your PIN is securely protected and never stored as plain text.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-muted-foreground">
                  New PIN
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="4–6 digits"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-card px-3 text-center font-mono text-base tracking-[0.4em] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/50/20"
                  />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground">
                  Confirm PIN
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Re-enter PIN"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-card px-3 text-center font-mono text-base tracking-[0.4em] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/50/20"
                  />
                </label>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={savingPin || !pin || !confirmPin}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-primary/30 hover:bg-primary/90 disabled:opacity-50"
                >
                  <KeyRound className="h-4 w-4" />
                  {savingPin ? 'Saving…' : profile?.has_pin ? 'Update PIN' : 'Set Staff PIN'}
                </button>
                {profile?.has_pin && (
                  <button
                    type="button"
                    disabled={savingPin}
                    onClick={clearPin}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-card px-4 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                )}
              </div>
            </form>

            <form onSubmit={changePassword} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <Lock className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Change Password</h2>
              </div>
              <div className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-muted-foreground">
                  New Password
                  <input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary"
                  />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground">
                  Confirm New Password
                  <input
                    type="password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={savingPassword || !newPassword || !confirmPassword}
                className="mt-4 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-accent/40 bg-accent/20 px-5 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                {savingPassword ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
