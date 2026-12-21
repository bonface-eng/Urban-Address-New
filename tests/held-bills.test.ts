import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateClearHeldBill,
  findOpenHeldBillByPlate,
  isHeldUnpaidOrder,
  mergeHeldBillEvent,
  normalizePlate,
  reconcileReceiptHistoryWithServerIds,
} from '../src/lib/held-bills.ts';
import { canAccess, isAccountActive } from '../src/lib/permissions.ts';

function decide(
  subject: { role?: string | null; status?: string; assignedUnits?: string[]; isSuperAdmin?: boolean },
  callerId: string,
  order: { id: string; type?: string; status?: string; cashier_id?: string },
) {
  return evaluateClearHeldBill(
    {
      userId: callerId,
      role: subject.role,
      isSuperAdmin: subject.isSuperAdmin,
      isActive: isAccountActive(subject),
      hasClearPermission: canAccess(subject, 'held_bills_clear'),
      assignedUnits: subject.assignedUnits,
    },
    order,
  );
}

test('normalizePlate removes spaces and uppercases', () => {
  assert.equal(normalizePlate(' kcb 310p '), 'KCB310P');
  assert.equal(normalizePlate('KCW281U'), 'KCW281U');
  assert.equal(normalizePlate(null), '');
});

test('isHeldUnpaidOrder rejects paid, receipted, or cancelled orders', () => {
  assert.equal(isHeldUnpaidOrder({ id: '1', status: 'PENDING', payment_status: null }), true);
  assert.equal(isHeldUnpaidOrder({ id: '2', status: 'UNPAID' }), true);
  assert.equal(isHeldUnpaidOrder({ id: '3', status: 'AWAITING_PAYMENT' }), true);
  assert.equal(isHeldUnpaidOrder({ id: '4', status: 'PAID' }), false);
  assert.equal(isHeldUnpaidOrder({ id: '5', status: 'PENDING', payment_status: 'PAID' }), false);
  assert.equal(isHeldUnpaidOrder({ id: '6', status: 'PENDING', payment_ref: 'SKJ123' }), false);
  assert.equal(isHeldUnpaidOrder({ id: '7', status: 'PENDING', paid_at: 1700000000 }), false);
  assert.equal(isHeldUnpaidOrder({ id: '8', status: 'CANCELLED' }), false);
});

test('evaluateClearHeldBill enforces role, station, ownership, and unpaid-only guard', () => {
  const unpaidCarwash = { id: 'o1', type: 'CARWASH', status: 'PENDING', cashier_id: 'cashier-1' };
  const paidCarwash = { id: 'o2', type: 'CARWASH', status: 'PAID', cashier_id: 'cashier-1' };

  assert.deepEqual(decide({ role: 'ADMIN', status: 'active' }, 'admin-1', unpaidCarwash), { allowed: true });
  assert.deepEqual(decide({ role: 'MANAGER', status: 'active' }, 'mgr-1', unpaidCarwash), { allowed: true });
  // Never clear a paid order even as ADMIN
  assert.deepEqual(decide({ role: 'ADMIN', status: 'active' }, 'admin-1', paidCarwash), {
    allowed: false,
    reason: 'paid_or_not_held',
  });
  // Cashier can clear own bill at assigned station
  assert.deepEqual(
    decide({ role: 'CASHIER', status: 'active', assignedUnits: ['CARWASH'] }, 'cashier-1', unpaidCarwash),
    { allowed: true },
  );
  // Cashier cannot clear another cashier's bill
  assert.deepEqual(
    decide({ role: 'CASHIER', status: 'active', assignedUnits: ['CARWASH'] }, 'cashier-2', unpaidCarwash),
    { allowed: false, reason: 'not_owner' },
  );
  // Cashier cannot clear bill from another station
  assert.deepEqual(
    decide({ role: 'CASHIER', status: 'active', assignedUnits: ['LOUNGE'] }, 'cashier-1', unpaidCarwash),
    { allowed: false, reason: 'wrong_station' },
  );
  // Attendant, Storekeeper, Kitchen, Supervisor denied by default
  assert.deepEqual(decide({ role: 'ATTENDANT', status: 'active' }, 'cashier-1', unpaidCarwash), {
    allowed: false,
    reason: 'denied',
  });
  assert.deepEqual(decide({ role: 'SUPERVISOR', status: 'active' }, 'sup-1', unpaidCarwash), {
    allowed: false,
    reason: 'denied',
  });
  assert.deepEqual(decide({ role: 'STOREKEEPER', status: 'active' }, 'sk-1', unpaidCarwash), {
    allowed: false,
    reason: 'denied',
  });
});

test('findOpenHeldBillByPlate matches normalised plate on unpaid bills only', () => {
  const bills = [
    { id: '1', plate_number: 'KCW 281U', status: 'PENDING' },
    { id: '2', plate_number: 'KCB310P', status: 'PAID' },
  ];
  assert.equal(findOpenHeldBillByPlate(bills, 'kcw281u')?.id, '1');
  assert.equal(findOpenHeldBillByPlate(bills, 'KCB 310P'), null);
});

test('mergeHeldBillEvent inserts, updates, drops paid, and drops deleted rows', () => {
  const initial = [
    { id: 'a', type: 'CARWASH', status: 'PENDING', timestamp_ms: 100, plate_number: 'KDA111A' },
  ];

  const inserted = mergeHeldBillEvent(
    initial,
    { eventType: 'INSERT', new: { id: 'b', type: 'CARWASH', status: 'PENDING', timestamp_ms: 200, plate_number: 'KDB222B' } },
    'CARWASH',
  );
  assert.deepEqual(inserted.map((x) => x.id), ['b', 'a']);

  const afterPaid = mergeHeldBillEvent(
    inserted,
    { eventType: 'UPDATE', new: { id: 'b', type: 'CARWASH', status: 'PAID' } },
    'CARWASH',
  );
  assert.deepEqual(afterPaid.map((x) => x.id), ['a']);

  const afterDelete = mergeHeldBillEvent(
    afterPaid,
    { eventType: 'DELETE', old: { id: 'a' } },
    'CARWASH',
  );
  assert.equal(afterDelete.length, 0);
});

test('reconcileReceiptHistoryWithServerIds drops deleted order IDs quietly', () => {
  const history = [{ id: 'keep-1' }, { id: 'deleted-2' }, { id: '' }];
  const live = new Set(['keep-1']);
  assert.deepEqual(reconcileReceiptHistoryWithServerIds(history, live), [{ id: 'keep-1' }]);
});
