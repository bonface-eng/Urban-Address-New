/**
 * Pure, dependency-free helpers for held-bill lifecycle, clearance authorization,
 * duplicate-hold detection, and realtime/cache reconciliation.
 *
 * Uses zero runtime relative imports so both Next.js and Node's built-in
 * `node --test` runner execute it cleanly without loader flags.
 */

import type { RealtimeChangePayload } from './realtime-merge';

export const HELD_UNPAID_STATUSES = new Set(['PENDING', 'UNPAID', 'AWAITING_PAYMENT']);

export interface HeldBillCallerContext {
  userId?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean;
  isActive: boolean;
  hasClearPermission: boolean;
  assignedUnits?: readonly string[] | null;
}

export interface HeldBillCheckTarget {
  id: string;
  type?: string | null;
  status?: string | null;
  payment_status?: string | null;
  paid_at?: number | string | null;
  payment_ref?: string | null;
  payment_receipt?: string | null;
  cashier_id?: string | null;
  plate_number?: string | null;
  timestamp_ms?: number | null;
  created_at?: string | null;
}

export function normalizePlate(plate: string | null | undefined): string {
  return String(plate || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim();
}

function normalizeCallerRole(role: string | null | undefined): string {
  const clean = String(role || '').trim().toUpperCase();
  if (clean === 'SUPERADMIN') return 'SUPER_ADMIN';
  return clean;
}

export function isHeldUnpaidOrder(order: HeldBillCheckTarget | null | undefined): boolean {
  if (!order) return false;
  const status = String(order.status || '').trim().toUpperCase();
  const paymentStatus = String(order.payment_status || '').trim().toUpperCase();
  if (!HELD_UNPAID_STATUSES.has(status)) return false;
  if (paymentStatus === 'PAID' || paymentStatus === 'REFUNDED') return false;
  if (order.paid_at !== null && order.paid_at !== undefined && order.paid_at !== 0 && order.paid_at !== '') {
    return false;
  }
  if (String(order.payment_ref || '').trim()) return false;
  if (String(order.payment_receipt || '').trim()) return false;
  return true;
}

export type ClearBillDecision =
  | { allowed: true }
  | { allowed: false; reason: 'inactive' | 'paid_or_not_held' | 'denied' | 'wrong_station' | 'not_owner' };

/**
 * Single decision rule for clearing a held bill:
 * - Caller must be an active account granted `held_bills_clear` by `src/lib/permissions.ts`.
 * - Order MUST still be held/unpaid (never allows clearing a PAID order).
 * - SUPER_ADMIN, ADMIN, MANAGER can clear any held bill.
 * - CASHIER / CASHIER_CARWASH can clear only unpaid bills THEY created at their assigned station.
 * - Everyone else is denied.
 */
export function evaluateClearHeldBill(
  caller: HeldBillCallerContext | null | undefined,
  order: HeldBillCheckTarget | null | undefined,
): ClearBillDecision {
  if (!caller || !caller.isActive) {
    return { allowed: false, reason: 'inactive' };
  }
  if (!isHeldUnpaidOrder(order)) {
    return { allowed: false, reason: 'paid_or_not_held' };
  }
  if (!caller.hasClearPermission) {
    return { allowed: false, reason: 'denied' };
  }

  const role = normalizeCallerRole(caller.role);
  if (caller.isSuperAdmin || role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MANAGER') {
    return { allowed: true };
  }

  if (role === 'CASHIER' || role === 'CASHIER_CARWASH') {
    const orderType = String(order?.type || '').trim().toUpperCase();
    const units = (caller.assignedUnits || [])
      .map((u) => String(u || '').trim().toUpperCase())
      .filter(Boolean);
    if (units.length > 0 && orderType && !units.includes(orderType)) {
      return { allowed: false, reason: 'wrong_station' };
    }
    if (!caller.userId || !order?.cashier_id || String(order.cashier_id) !== String(caller.userId)) {
      return { allowed: false, reason: 'not_owner' };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'denied' };
}

export function findOpenHeldBillByPlate<T extends HeldBillCheckTarget>(
  bills: readonly T[],
  plate: string | null | undefined,
): T | null {
  const norm = normalizePlate(plate);
  if (norm.length < 3) return null;
  for (const bill of bills) {
    if (isHeldUnpaidOrder(bill) && normalizePlate(bill.plate_number) === norm) {
      return bill;
    }
  }
  return null;
}

/**
 * Merges a Realtime `orders` event into a station's held-bill list.
 * Drops orders that were deleted or transitioned out of held/unpaid status (e.g. PAID/CANCELLED).
 */
export function mergeHeldBillEvent<T extends HeldBillCheckTarget>(
  bills: readonly T[],
  payload: RealtimeChangePayload<T>,
  stationType: string,
): T[] {
  const targetStation = stationType.trim().toUpperCase();

  if (payload.eventType === 'DELETE') {
    const oldId = payload.old?.id;
    if (!oldId) return [...bills];
    return bills.filter((b) => String(b.id) !== String(oldId));
  }

  const next = payload.new as T | null | undefined;
  if (!next?.id) return [...bills];

  const orderId = String(next.id);
  const existing = bills.find((b) => String(b.id) === orderId);
  const merged = (existing ? { ...existing, ...next } : next) as T;
  const orderType = String(merged.type || '').trim().toUpperCase();

  if (orderType !== targetStation || !isHeldUnpaidOrder(merged)) {
    return bills.filter((b) => String(b.id) !== orderId);
  }

  const without = bills.filter((b) => String(b.id) !== orderId);
  const nextList = [merged, ...without];
  nextList.sort((a, b) => {
    const ta = Number(a.timestamp_ms || 0) || (a.created_at ? new Date(a.created_at).getTime() : 0);
    const tb = Number(b.timestamp_ms || 0) || (b.created_at ? new Date(b.created_at).getTime() : 0);
    return tb - ta;
  });
  return nextList;
}

/**
 * Drops any locally cached receipt entries whose order ID is no longer present on the server
 * (prevents deleted bills from reappearing from localStorage).
 */
export function reconcileReceiptHistoryWithServerIds<T extends { id?: string | null; status?: string | null }>(
  history: readonly T[],
  existingOrderIds: ReadonlySet<string>,
): T[] {
  return history.filter((entry) => {
    const id = String(entry.id || '').trim();
    if (!id) return false;
    return existingOrderIds.has(id);
  });
}
