'use client';

import type { ReceiptData } from './receipt-utils';

const STORAGE_PREFIX = 'uax_receipt_history_v1_';
const MAX_HISTORY = 25;

function keyFor(department: string): string {
  return `${STORAGE_PREFIX}${String(department || 'GEN').toUpperCase()}`;
}

export function loadReceiptHistory(department: string): ReceiptData[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(keyFor(department));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReceiptData[]) : [];
  } catch {
    return [];
  }
}

export function saveReceiptToHistory(department: string, receipt: ReceiptData): ReceiptData[] {
  if (typeof window === 'undefined') return [receipt];
  const existing = loadReceiptHistory(department);
  const receiptKey = receipt.receiptNumber || receipt.id;
  // Prevent duplicate entries for the same receipt number.
  const deduped = existing.filter((r) => (r.receiptNumber || r.id) !== receiptKey);
  const next = [receipt, ...deduped].slice(0, MAX_HISTORY);
  try {
    window.localStorage.setItem(keyFor(department), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully.
  }
  return next;
}

export function markReceiptReprinted(department: string, receiptId: string): ReceiptData[] {
  if (typeof window === 'undefined') return [];
  const existing = loadReceiptHistory(department);
  const next = existing.map((r) =>
    (r.receiptNumber || r.id) === receiptId
      ? { ...r, reprintCount: (r.reprintCount || 0) + 1 }
      : r
  );
  try {
    window.localStorage.setItem(keyFor(department), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully.
  }
  return next;
}
