import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChangeSummary,
  checkAdminSafety,
  validateStaffEdit,
} from '../src/lib/staff-validation.ts';

test('validateStaffEdit checks name, phone, salary, and rate bounds', () => {
  assert.equal(validateStaffEdit({ id: 'u1', display_name: 'A', role: 'ATTENDANT' }).ok, false);
  assert.equal(validateStaffEdit({ id: 'u1', display_name: 'Jane Doe', phone_number: 'abc', role: 'ATTENDANT' }).ok, false);
  assert.equal(validateStaffEdit({ id: 'u1', display_name: 'Jane Doe', role: 'ATTENDANT', base_salary: -100 }).ok, false);
  assert.equal(validateStaffEdit({ id: 'u1', display_name: 'Jane Doe', role: 'ATTENDANT', commission_rate_override: 120 }).ok, false);

  const ok = validateStaffEdit({
    id: 'u1',
    display_name: '  Jane Doe  ',
    phone_number: '+254 712 345 678',
    role: 'attendant',
    account_status: 'active',
    assigned_units: ['carwash', 'CARWASH', 'invalid'],
    base_salary: 18000,
    pay_frequency: 'monthly',
    commission_rate_override: 30,
    start_date: '2026-01-15',
    admin_notes: 'Lead bay attendant',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.display_name, 'Jane Doe');
    assert.equal(ok.data.role, 'ATTENDANT');
    assert.deepEqual(ok.data.assigned_units, ['CARWASH']);
    assert.equal(ok.data.base_salary, 18000);
    assert.equal(ok.data.pay_frequency, 'MONTHLY');
  }
});

test('checkAdminSafety blocks self-demotion/suspension and last active admin removal', () => {
  // Self demotion
  assert.equal(
    checkAdminSafety({
      actorId: 'a1',
      targetId: 'a1',
      targetCurrentRole: 'ADMIN',
      targetCurrentlyDisabled: false,
      nextRole: 'CASHIER',
      nextStatus: 'active',
      activeAdminCount: 3,
    }).ok,
    false,
  );
  // Self suspension
  assert.equal(
    checkAdminSafety({
      actorId: 'a1',
      targetId: 'a1',
      targetCurrentRole: 'ADMIN',
      targetCurrentlyDisabled: false,
      nextRole: 'ADMIN',
      nextStatus: 'suspended',
      activeAdminCount: 3,
    }).ok,
    false,
  );
  // Last active admin demotion by someone else (edge check)
  assert.equal(
    checkAdminSafety({
      actorId: 'm1',
      targetId: 'a1',
      targetCurrentRole: 'SUPER_ADMIN',
      targetCurrentlyDisabled: false,
      nextRole: 'MANAGER',
      nextStatus: 'active',
      activeAdminCount: 1,
    }).ok,
    false,
  );
  // Safe update when multiple admins exist
  assert.equal(
    checkAdminSafety({
      actorId: 'a1',
      targetId: 'a2',
      targetCurrentRole: 'ADMIN',
      targetCurrentlyDisabled: false,
      nextRole: 'MANAGER',
      nextStatus: 'active',
      activeAdminCount: 2,
    }).ok,
    true,
  );
});

test('buildChangeSummary lists only changed fields', () => {
  const diff = buildChangeSummary(
    { display_name: 'Jane', role: 'ATTENDANT', base_salary: 0 },
    { display_name: 'Jane Doe', role: 'ATTENDANT', base_salary: 15000 },
  );
  assert.equal(diff.length, 2);
  assert.equal(diff[0].field, 'Full name');
  assert.equal(diff[1].field, 'Base salary (KES)');
});
