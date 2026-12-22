'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, ExternalLink, Lock, MapPin, Pencil, Phone, Plus, Search, Star } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type BranchLocation = {
  address?: string;
  town?: string;
  county?: string;
  country?: string;
  postalCode?: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  mapsUrl?: string;
};

type BranchRow = {
  id: string;
  business_id: string;
  name: string;
  code: string;
  status: 'ACTIVE' | 'INACTIVE';
  is_primary: boolean;
  location: BranchLocation | null;
  phone: string | null;
  created_at?: string;
};

type BranchForm = {
  name: string;
  code: string;
  address: string;
  town: string;
  county: string;
  country: string;
  landmark: string;
  phone: string;
  mapsUrl: string;
  status: 'ACTIVE' | 'INACTIVE';
};

const EMPTY_FORM: BranchForm = {
  name: '',
  code: '',
  address: '',
  town: '',
  county: '',
  country: 'Kenya',
  landmark: '',
  phone: '',
  mapsUrl: '',
  status: 'ACTIVE',
};

const slugify = (v: string) =>
  v.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function BranchesPage() {
  const supabase = getSupabaseBrowserClient();
  const [canEdit, setCanEdit] = useState(false);
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BranchForm>(EMPTY_FORM);

  const loadBranches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: me } = await supabase
          .from('profiles')
          .select('role, is_super_admin')
          .eq('id', user.id)
          .maybeSingle();
        setCanEdit(Boolean(me?.is_super_admin) || String(me?.role || '').toUpperCase() === 'SUPER_ADMIN');
      }

      const { data, error: fetchErr } = await supabase
        .from('branches')
        .select('id, business_id, name, code, status, is_primary, location, phone, created_at')
        .order('created_at', { ascending: true });
      if (fetchErr) throw fetchErr;
      setBranches((data || []) as BranchRow[]);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load branches right now. Please try again.", 'BRANCHES_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const visibleBranches = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return branches;
    return branches.filter((b) =>
      [b.name, b.code, b.location?.town, b.location?.county, b.location?.address]
        .some((v) => String(v || '').toLowerCase().includes(term))
    );
  }, [branches, search]);

  const activeCount = branches.filter((b) => b.status === 'ACTIVE').length;
  const primaryBranch = branches.find((b) => b.is_primary);

  function startEdit(branch: BranchRow) {
    setEditingId(branch.id);
    setForm({
      name: branch.name || '',
      code: branch.code || '',
      address: branch.location?.address || '',
      town: branch.location?.town || '',
      county: branch.location?.county || '',
      country: branch.location?.country || 'Kenya',
      landmark: branch.location?.landmark || '',
      phone: branch.phone || '',
      mapsUrl: branch.location?.mapsUrl || '',
      status: branch.status || 'ACTIVE',
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function saveBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setError(null);
    setNotice(null);

    if (!form.name.trim() || !form.town.trim() || !form.county.trim()) {
      setError('Branch name, town, and county are required.');
      return;
    }
    const code = slugify(form.code || form.name);
    if (!code) {
      setError('Provide a valid branch code.');
      return;
    }
    if (branches.some((b) => b.code === code && b.id !== editingId)) {
      setError('A branch with that code already exists. Use a unique code.');
      return;
    }
    if (form.mapsUrl.trim()) {
      try {
        const u = new URL(form.mapsUrl.trim());
        if (u.protocol !== 'https:') throw new Error('HTTPS');
      } catch {
        setError('Use a valid HTTPS Google Maps link.');
        return;
      }
    }

    setSaving(true);
    const now = Date.now();
    const location: BranchLocation = {
      address: form.address.trim(),
      town: form.town.trim(),
      county: form.county.trim(),
      country: form.country.trim() || 'Kenya',
      landmark: form.landmark.trim(),
      mapsUrl: form.mapsUrl.trim(),
    };

    try {
      if (editingId) {
        const { error: updErr } = await supabase
          .from('branches')
          .update({
            name: form.name.trim(),
            code,
            location,
            phone: form.phone.trim() || null,
            status: form.status,
            updated_at_ms: now,
          })
          .eq('id', editingId);
        if (updErr) throw updErr;
        setNotice(`Branch "${form.name.trim()}" updated successfully.`);
      } else {
        const { error: insErr } = await supabase.from('branches').insert({
          business_id: 'urban-address',
          name: form.name.trim(),
          code,
          location,
          phone: form.phone.trim() || null,
          status: form.status,
          is_primary: branches.length === 0,
          created_at_ms: now,
          updated_at_ms: now,
        });
        if (insErr) throw insErr;
        setNotice(`Branch "${form.name.trim()}" created successfully.`);
      }
      resetForm();
      loadBranches();
    } catch (err) {
      setError(friendlyError(err, "We couldn't save this branch. Please check your entries and try again.", 'BRANCHES_SAVE'));
    } finally {
      setSaving(false);
    }
  }

  async function setPrimary(branchId: string) {
    if (!canEdit) return;
    setError(null);
    setNotice(null);
    try {
      await supabase.from('branches').update({ is_primary: false }).neq('id', branchId);
      const { error: updErr } = await supabase.from('branches').update({ is_primary: true }).eq('id', branchId);
      if (updErr) throw updErr;
      setNotice('Primary branch updated.');
      loadBranches();
    } catch (err) {
      setError(friendlyError(err, "We couldn't update the main branch right now.", 'BRANCHES_PRIMARY'));
    }
  }

  async function toggleStatus(branch: BranchRow) {
    if (!canEdit) return;
    if (branch.is_primary && branch.status === 'ACTIVE' && activeCount <= 1) {
      setError('Keep at least one active primary branch before deactivating this location.');
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: updErr } = await supabase
        .from('branches')
        .update({ status: branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE', updated_at_ms: Date.now() })
        .eq('id', branch.id);
      if (updErr) throw updErr;
      setNotice(`Branch "${branch.name}" ${branch.status === 'ACTIVE' ? 'deactivated' : 'activated'}.`);
      loadBranches();
    } catch (err) {
      setError(friendlyError(err, "We couldn't update this branch's status. Please try again.", 'BRANCHES_STATUS'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Branches & Locations"
        description="Manage Urban Auto Express branches, primary location status, contact details, and regional settings."
        icon={Building2}
        dark
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" /> New Branch
            </button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <DarkStatCard icon={Building2} label="Total Branches" value={String(branches.length)} sub="Preserved business relationships" />
        <LightStatCard icon={MapPin} label="Active Locations" value={String(activeCount)} sub="Operational sites" />
        <DarkStatCard icon={Star} label="Primary Branch" value={primaryBranch?.name || 'Not Set'} sub={primaryBranch?.location?.town || 'Select a primary branch'} accent />
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Branch Directory</h2>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search branch, town, county..."
                className="h-10 w-full rounded-xl border border-border pl-9 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />)}</div>
          ) : visibleBranches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">
              {MESSAGES.emptyBranches}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleBranches.map((branch) => {
                const mapHref =
                  branch.location?.mapsUrl ||
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    [branch.location?.address, branch.location?.town, branch.location?.county, branch.location?.country]
                      .filter(Boolean)
                      .join(', ')
                  )}`;
                return (
                  <article key={branch.id} className="rounded-xl border border-border bg-muted/50 p-4 transition hover:border-primary/50">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-foreground">{branch.name}</h3>
                          <span className="rounded border border-accent/40 bg-accent/20 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">{branch.code}</span>
                          {branch.is_primary && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-white">
                              <Star className="h-3 w-3" /> Primary
                            </span>
                          )}
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${branch.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
                            {branch.status}
                          </span>
                        </div>
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 text-primary" />
                          {[branch.location?.address, branch.location?.town, branch.location?.county, branch.location?.country].filter(Boolean).join(', ') || 'Location not specified'}
                        </p>
                        {branch.phone && (
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Phone className="h-3.5 w-3.5" /> {branch.phone}
                          </p>
                        )}
                      </div>
                      <a
                        href={mapHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground hover:border-primary"
                      >
                        Map <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    {canEdit && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-border/70 pt-3">
                        <button type="button" onClick={() => startEdit(branch)} className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white hover:bg-primary/90">
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        {!branch.is_primary && branch.status === 'ACTIVE' && (
                          <button type="button" onClick={() => setPrimary(branch.id)} className="rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-[11px] font-bold text-[#c2410c] hover:bg-orange-100">
                            Set Primary
                          </button>
                        )}
                        <button type="button" onClick={() => toggleStatus(branch)} className="rounded-lg border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-muted-foreground hover:bg-muted">
                          {branch.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-accent/40 bg-secondary p-5 text-foreground shadow-sm">
          {!canEdit ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Lock className="h-8 w-8 text-primary" />
              <p className="mt-3 text-sm font-bold text-foreground">Read-Only Branch View</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Creating or updating branch records requires Super Admin access.
              </p>
            </div>
          ) : (
            <form onSubmit={saveBranch} className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
                {editingId ? 'Edit Branch' : 'Create New Branch'}
              </h2>
              <label className="block text-xs font-semibold text-muted-foreground">
                Branch Name *
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">
                Unique Code (auto-generated if blank)
                <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. naka-center" className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-muted-foreground">
                  Town *
                  <input required value={form.town} onChange={(e) => setForm({ ...form, town: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground">
                  County *
                  <input required value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-muted-foreground">
                Street Address
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">
                Phone Number
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0789622622" className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">
                Google Maps Link (HTTPS)
                <input value={form.mapsUrl} onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })} placeholder="https://maps.google.com/..." className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">
                Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })} className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </label>
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={saving} className="min-h-[42px] flex-1 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-primary/30 hover:bg-primary/90 disabled:opacity-50">
                  {saving ? 'Saving…' : editingId ? 'Update Branch' : 'Create Branch'}
                </button>
                {editingId && (
                  <button type="button" onClick={resetForm} className="min-h-[42px] rounded-xl border border-border bg-card px-4 text-xs font-semibold text-muted-foreground hover:bg-accent/20">
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
