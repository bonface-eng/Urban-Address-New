'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  History,
  Lock,
  RefreshCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtDate } from '@/lib/utils';
import { friendlyError, MESSAGES } from '@/lib/messages';
import {
  ADMIN_STAFF_ROLES,
  FEATURE_ROLES,
  FEATURES,
  ROLE_DEFAULTS,
  resolveFeatureAccess,
  type AccessLevel,
} from '@/lib/feature-access';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type StaffProfile = {
  id: string;
  uid: string;
  display_name: string;
  email: string;
  role: string;
  status: string | null;
  disabled: boolean;
  is_super_admin: boolean;
  assigned_units: string[] | null;
  approval_status: string | null;
  requested_role: string | null;
  requested_units: string[] | null;
  approval_requested_at: string | null;
};

type OverrideRow = { user_id: string; feature_key: string; level: AccessLevel };
type AuditRow = { id: string; action: string; details?: string; role?: string; created_at: string; module?: string };

const LEVELS: AccessLevel[] = ['none', 'view', 'manage'];

export default function AccessMatrixPage() {
  const supabase = getSupabaseBrowserClient();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'matrix' | 'approvals' | 'overrides' | 'audit'>('matrix');

  const [defaultsMap, setDefaultsMap] = useState<Record<string, Partial<Record<string, AccessLevel>>>>(ROLE_DEFAULTS);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [overrides, setOverrides] = useState<OverrideRow[]>([]);
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setAuthorized(false);
        return;
      }
      const { data: me } = await supabase
        .from('profiles')
        .select('role, is_super_admin')
        .eq('id', user.id)
        .maybeSingle();

      const myRole = String(me?.role || '').toUpperCase();
      const canManage = Boolean(me?.is_super_admin) || myRole === 'SUPER_ADMIN' || myRole === 'ADMIN';
      if (!canManage) {
        setAuthorized(false);
        setLoading(false);
        return;
      }
      setAuthorized(true);
      setIsSuperAdmin(Boolean(me?.is_super_admin) || myRole === 'SUPER_ADMIN');

      const [defRes, profRes, ovRes, audRes] = await Promise.all([
        supabase.from('feature_access_defaults').select('role, feature_key, level'),
        supabase
          .from('profiles')
          .select('id, uid, display_name, email, role, status, disabled, is_super_admin, assigned_units, approval_status, requested_role, requested_units, approval_requested_at')
          .order('display_name', { ascending: true })
          .limit(500),
        supabase.from('feature_access_overrides').select('user_id, feature_key, level'),
        supabase.from('audit_logs').select('id, action, details, role, created_at').order('created_at', { ascending: false }).limit(80),
      ]);

      const mergedDefaults: Record<string, Partial<Record<string, AccessLevel>>> = {};
      for (const r of FEATURE_ROLES) {
        mergedDefaults[r] = { ...(ROLE_DEFAULTS[r] || {}) };
      }
      if (!defRes.error && Array.isArray(defRes.data)) {
        for (const row of defRes.data as Array<{ role: string; feature_key: string; level: AccessLevel }>) {
          mergedDefaults[row.role] = mergedDefaults[row.role] || {};
          mergedDefaults[row.role][row.feature_key] = row.level;
        }
      }
      setDefaultsMap(mergedDefaults);
      if (!profRes.error) {
        const list = (profRes.data || []) as StaffProfile[];
        setStaff(list);
        if (!selectedUserId && list.length > 0) {
          const firstNonAdmin = list.find((s) => !ADMIN_STAFF_ROLES.has(String(s.role || '').toUpperCase()));
          setSelectedUserId((firstNonAdmin || list[0]).id);
        }
      }
      if (!ovRes.error) setOverrides((ovRes.data || []) as OverrideRow[]);
      if (!audRes.error) setAuditRows((audRes.data || []) as AuditRow[]);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load team permissions right now. Please try again.", 'ACCESS_MATRIX_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase, selectedUserId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSuperAdminCount = useMemo(
    () =>
      staff.filter(
        (s) =>
          (s.is_super_admin || String(s.role || '').toUpperCase() === 'SUPER_ADMIN') &&
          !s.disabled &&
          String(s.status || 'active').toLowerCase() === 'active'
      ).length,
    [staff]
  );

  const pendingApprovals = useMemo(
    () => staff.filter((s) => s.approval_status === 'pending'),
    [staff]
  );

  async function updateRoleDefault(role: string, featureKey: string, nextLevel: AccessLevel) {
    if (ADMIN_STAFF_ROLES.has(role)) return;
    const key = `${role}:${featureKey}`;
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      const { error: upErr } = await supabase
        .from('feature_access_defaults')
        .upsert({ role, feature_key: featureKey, level: nextLevel, updated_at: new Date().toISOString() }, { onConflict: 'role,feature_key' });
      if (upErr) throw upErr;
      setDefaultsMap((prev) => ({
        ...prev,
        [role]: { ...(prev[role] || {}), [featureKey]: nextLevel },
      }));
      setNotice(`Updated ${role} permission for ${featureKey} to "${nextLevel}".`);
    } catch (err) {
      setError(friendlyError(err, "We couldn't save that permission change. Please try again.", 'ACCESS_MATRIX_DEFAULT'));
    } finally {
      setBusyKey(null);
    }
  }

  async function decideAccess(target: StaffProfile, approve: boolean) {
    setBusyKey(`decide:${target.id}`);
    setError(null);
    setNotice(null);
    try {
      const { error: rpcErr } = await supabase.rpc('decide_staff_access', {
        target_user_id: target.id,
        decision: approve ? 'approve' : 'reject',
        assigned_role: approve ? target.requested_role || 'ATTENDANT' : 'CLIENT',
        assigned_units: approve ? target.requested_units || [] : [],
        rejection_reason: approve ? null : 'Rejected by administrator via Access Matrix.',
      });
      if (rpcErr) throw rpcErr;
      setNotice(`${target.display_name || target.email} access request ${approve ? 'approved' : 'rejected'}.`);
      loadData();
    } catch (err) {
      setError(friendlyError(err, "We couldn't save that approval decision. Please try again.", 'ACCESS_MATRIX_DECIDE'));
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleSuspend(target: StaffProfile) {
    const isCurrentlyBlocked = target.disabled || String(target.status || '').toLowerCase() === 'suspended';
    const isTargetSuper = target.is_super_admin || String(target.role || '').toUpperCase() === 'SUPER_ADMIN';

    // Last active Super Admin protection
    if (!isCurrentlyBlocked && isTargetSuper && activeSuperAdminCount <= 1) {
      setError('Protection active: You cannot suspend or disable the last active Super Admin account.');
      return;
    }

    setBusyKey(`suspend:${target.id}`);
    setError(null);
    setNotice(null);
    try {
      const { error: updErr } = await supabase
        .from('profiles')
        .update({
          disabled: !isCurrentlyBlocked,
          status: isCurrentlyBlocked ? 'active' : 'suspended',
          suspended_at: isCurrentlyBlocked ? null : new Date().toISOString(),
        })
        .eq('id', target.id);
      if (updErr) throw updErr;
      setNotice(`${target.display_name || target.email} has been ${isCurrentlyBlocked ? 'reactivated' : 'suspended'}.`);
      loadData();
    } catch (err) {
      setError(friendlyError(err, "We couldn't update this account status. Please try again.", 'ACCESS_MATRIX_STATUS'));
    } finally {
      setBusyKey(null);
    }
  }

  async function saveOverride(userId: string, featureKey: string, level: AccessLevel | 'inherit') {
    setBusyKey(`ov:${userId}:${featureKey}`);
    setError(null);
    setNotice(null);
    try {
      if (level === 'inherit') {
        const { error: delErr } = await supabase
          .from('feature_access_overrides')
          .delete()
          .eq('user_id', userId)
          .eq('feature_key', featureKey);
        if (delErr) throw delErr;
        setOverrides((prev) => prev.filter((o) => !(o.user_id === userId && o.feature_key === featureKey)));
      } else {
        const { error: upErr } = await supabase
          .from('feature_access_overrides')
          .upsert({ user_id: userId, feature_key: featureKey, level, updated_at: new Date().toISOString() }, { onConflict: 'user_id,feature_key' });
        if (upErr) throw upErr;
        setOverrides((prev) => {
          const rest = prev.filter((o) => !(o.user_id === userId && o.feature_key === featureKey));
          return [...rest, { user_id: userId, feature_key: featureKey, level }];
        });
      }
      setNotice(`Updated staff override for ${featureKey}.`);
    } catch (err) {
      setError(friendlyError(err, "We couldn't save that custom permission. Please try again.", 'ACCESS_MATRIX_OVERRIDE'));
    } finally {
      setBusyKey(null);
    }
  }

  const selectedStaff = staff.find((s) => s.id === selectedUserId) || null;
  const userOverridesMap = useMemo(() => {
    const map: Record<string, AccessLevel> = {};
    for (const o of overrides) {
      if (o.user_id === selectedUserId) map[o.feature_key] = o.level;
    }
    return map;
  }, [overrides, selectedUserId]);

  if (authorized === false) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Administration"
          title="Access Matrix"
          description="Restricted to authorised SUPER ADMIN and ADMIN accounts."
          icon={Lock}
          dark
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          You do not have permission to manage role permissions, staff approvals, or access overrides.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration · Security"
        title="Access Matrix"
        description="Manage role defaults (including CASHIER_CARWASH), staff-specific overrides, access approvals, suspension, and audit history with last active Super Admin protection."
        icon={ShieldCheck}
        dark
        actions={
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DarkStatCard icon={ShieldCheck} label="Active Super Admins" value={String(activeSuperAdminCount)} sub="Last-admin deletion/lock protected" accent />
        <LightStatCard icon={UserCheck} label="Pending Requests" value={String(pendingApprovals.length)} sub="Awaiting approval decision" />
        <LightStatCard icon={ShieldAlert} label="Protected Features" value={String(FEATURES.length)} sub={`${FEATURE_ROLES.length} compatible roles`} />
        <DarkStatCard icon={History} label="User Overrides" value={String(overrides.length)} sub="Custom access settings" />
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'matrix', label: 'Role Matrix' },
          { id: 'approvals', label: `Pending Approvals (${pendingApprovals.length})` },
          { id: 'overrides', label: 'Staff Overrides & Status' },
          { id: 'audit', label: 'Audit History' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`min-h-[42px] rounded-xl px-4 text-xs font-bold uppercase tracking-wider transition ${
              tab === t.id ? 'bg-primary text-white shadow-sm shadow-primary/30' : 'border border-border bg-card text-muted-foreground hover:border-accent/40 hover:text-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'matrix' && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-xs">
              <thead>
                <tr className="border-b border-accent/40 bg-secondary text-left text-[10px] font-bold uppercase tracking-wider text-primary">
                  <th className="sticky left-0 z-10 bg-secondary px-4 py-3">Feature</th>
                  {FEATURE_ROLES.map((role) => (
                    <th key={role} className="px-2 py-3 text-center whitespace-nowrap">
                      {role.replace('_', ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FEATURES.map((feat) => (
                  <tr key={feat.key} className="border-b border-border last:border-0 hover:bg-muted/70">
                    <td className="sticky left-0 bg-card px-4 py-2.5">
                      <p className="font-semibold text-foreground">{feat.label}</p>
                      <p className="text-[10px] text-muted-foreground">{feat.section} · {feat.key}</p>
                    </td>
                    {FEATURE_ROLES.map((role) => {
                      const locked = ADMIN_STAFF_ROLES.has(role);
                      const level: AccessLevel = locked ? 'manage' : (defaultsMap[role]?.[feat.key] || 'none');
                      return (
                        <td key={role} className="px-2 py-2 text-center">
                          {locked ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-primary">
                              Manage
                            </span>
                          ) : (
                            <select
                              aria-label={`${role} ${feat.label}`}
                              disabled={busyKey === `${role}:${feat.key}`}
                              value={level}
                              onChange={(e) => updateRoleDefault(role, feat.key, e.target.value as AccessLevel)}
                              className={`h-8 rounded-lg border px-1.5 text-[10px] font-bold uppercase outline-none ${
                                level === 'manage'
                                  ? 'border-orange-300 bg-orange-50 text-[#c2410c]'
                                  : level === 'view'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-border bg-muted text-muted-foreground'
                              }`}
                            >
                              {LEVELS.map((l) => (
                                <option key={l} value={l}>{l}</option>
                              ))}
                            </select>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'approvals' && (
        <div className="space-y-3">
          {pendingApprovals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center text-sm text-muted-foreground">
              {MESSAGES.emptyApprovals}
            </div>
          ) : (
            pendingApprovals.map((req) => (
              <div key={req.id} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">{req.display_name || 'Unnamed Applicant'}</p>
                  <p className="text-xs text-muted-foreground">{req.email}</p>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Requested Role: <span className="rounded-full bg-orange-50 px-2 py-0.5 font-bold text-primary">{req.requested_role || '—'}</span> · Departments:{' '}
                    <strong>{(req.requested_units || []).join(', ') || 'None'}</strong>
                  </p>
                  {req.approval_requested_at && (
                    <p className="mt-1 text-[11px] text-muted-foreground">Requested: {fmtDate(req.approval_requested_at)}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `decide:${req.id}` || (['SUPER_ADMIN', 'ADMIN'].includes(String(req.requested_role || '').toUpperCase()) && !isSuperAdmin)}
                    onClick={() => decideAccess(req, true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `decide:${req.id}`}
                    onClick={() => decideAccess(req, false)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'overrides' && (
        <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Select Staff Account</h2>
            <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
              {staff.map((s) => {
                const blocked = s.disabled || String(s.status || '').toLowerCase() === 'suspended';
                const selected = s.id === selectedUserId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedUserId(s.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      selected ? 'border-[#FF6A00] bg-accent/20 text-foreground shadow-sm' : 'border-border bg-card hover:border-accent/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold">{s.display_name || s.email}</p>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${blocked ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {blocked ? 'Suspended' : 'Active'}
                      </span>
                    </div>
                    <p className={`mt-0.5 truncate text-[11px] ${selected ? 'text-primary' : 'text-muted-foreground'}`}>
                      {s.role} · {(s.assigned_units || []).join(', ') || 'No unit'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            {selectedStaff ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h3 className="text-base font-bold text-foreground">{selectedStaff.display_name || selectedStaff.email}</h3>
                    <p className="text-xs text-muted-foreground">
                      {selectedStaff.email} · Role: <strong>{selectedStaff.role}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === `suspend:${selectedStaff.id}`}
                    onClick={() => toggleSuspend(selectedStaff)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold uppercase tracking-wider text-white ${
                      selectedStaff.disabled || String(selectedStaff.status || '').toLowerCase() === 'suspended'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    {selectedStaff.disabled || String(selectedStaff.status || '').toLowerCase() === 'suspended' ? (
                      <>
                        <UserCheck className="h-4 w-4" /> Reactivate Account
                      </>
                    ) : (
                      <>
                        <UserX className="h-4 w-4" /> Suspend Account
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2">
                  {FEATURES.map((feat) => {
                    const currentOverride = userOverridesMap[feat.key];
                    const effective = resolveFeatureAccess(
                      {
                        role: selectedStaff.role,
                        isSuperAdmin: selectedStaff.is_super_admin,
                        status: selectedStaff.status,
                        disabled: selectedStaff.disabled,
                        assignedUnits: selectedStaff.assigned_units,
                      },
                      feat.key,
                      { defaults: defaultsMap, overrides: userOverridesMap }
                    );
                    return (
                      <div key={feat.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/70 px-3 py-2">
                        <div>
                          <p className="text-xs font-semibold text-foreground">{feat.label}</p>
                          <p className="text-[10px] text-muted-foreground">Effective: <strong className="uppercase">{effective}</strong></p>
                        </div>
                        <select
                          value={currentOverride || 'inherit'}
                          disabled={busyKey === `ov:${selectedStaff.id}:${feat.key}` || ADMIN_STAFF_ROLES.has(String(selectedStaff.role || '').toUpperCase())}
                          onChange={(e) => saveOverride(selectedStaff.id, feat.key, e.target.value as AccessLevel | 'inherit')}
                          className="h-8 rounded-lg border border-border bg-card px-2 text-[11px] font-semibold"
                        >
                          <option value="inherit">Use Role Default</option>
                          <option value="none">None (Deny)</option>
                          <option value="view">View</option>
                          <option value="manage">Manage</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select a staff account to manage overrides.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-xs">
              <thead>
                <tr className="border-b border-border bg-muted text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody>
                {auditRows.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No audit history entries found.</td></tr>
                ) : (
                  auditRows.map((a) => (
                    <tr key={a.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(a.created_at)}</td>
                      <td className="px-4 py-3 font-mono font-bold text-foreground">{a.action}</td>
                      <td className="px-4 py-3 text-muted-foreground">{a.role || '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground">{a.details || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
