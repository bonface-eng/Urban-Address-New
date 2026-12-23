import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_ROLES,
  canAccess,
  canAccessRoute,
  FEATURE_KEYS,
  getFirstAllowedRoute,
  isAccountActive,
  isFullAdmin,
} from '../src/lib/permissions.ts';

test('deny by default: null, unknown, CLIENT, pending, rejected, and suspended accounts get zero access', () => {
  const deniedSubjects = [
    null,
    undefined,
    { role: 'CLIENT' },
    { role: 'UNKNOWN_ROLE' },
    { role: '' },
    { role: 'CASHIER', approvalStatus: 'pending' },
    { role: 'ADMIN', approvalStatus: 'rejected' },
    { role: 'ADMIN', disabled: true },
    { role: 'MANAGER', status: 'suspended' },
  ];

  for (const subj of deniedSubjects) {
    for (const feature of FEATURE_KEYS) {
      assert.equal(canAccess(subj, feature), false, `Expected ${feature} denied for ${JSON.stringify(subj)}`);
    }
    assert.equal(canAccessRoute(subj, '/dashboard'), false);
  }
  assert.equal(isAccountActive({ role: 'CASHIER', approvalStatus: 'pending' }), false);
  assert.equal(isAccountActive({ role: 'ADMIN', disabled: false, status: 'active' }), true);
});

test('SUPER_ADMIN, ADMIN and MANAGER always keep full access (even if DB role_permissions tries to turn one off)', () => {
  const hostileMatrix = { ADMIN: { settings_admin: false, staff_manage: false } };
  for (const role of ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] as const) {
    for (const feature of FEATURE_KEYS) {
      assert.equal(canAccess({ role, status: 'active' }, feature, hostileMatrix), true);
    }
  }
});

test('CASHIER is least-privilege and scoped to assigned stations', () => {
  const loungeCashier = { role: 'CASHIER', assignedUnits: ['LOUNGE'], status: 'active' };
  assert.equal(canAccess(loungeCashier, 'pos_lounge'), true);
  assert.equal(canAccess(loungeCashier, 'pos_store'), false);
  assert.equal(canAccess(loungeCashier, 'pos_carwash'), false);
  assert.equal(canAccess(loungeCashier, 'receipts'), true);
  assert.equal(canAccess(loungeCashier, 'sales_history'), true);
  assert.equal(canAccess(loungeCashier, 'commissions_own'), false);
  assert.equal(canAccess(loungeCashier, 'commissions_all'), false);
  assert.equal(canAccessRoute(loungeCashier, '/commissions'), false);
  // Restricted admin/finance/inventory controls MUST be denied
  assert.equal(canAccess(loungeCashier, 'inventory_edit'), false);
  assert.equal(canAccess(loungeCashier, 'stock_adjust'), false);
  assert.equal(canAccess(loungeCashier, 'reports'), false);
  assert.equal(canAccess(loungeCashier, 'finance'), false);
  assert.equal(canAccess(loungeCashier, 'payroll'), false);
  assert.equal(canAccess(loungeCashier, 'staff_view'), false);
  assert.equal(canAccess(loungeCashier, 'staff_manage'), false);
  assert.equal(canAccess(loungeCashier, 'commissions_all'), false);
  assert.equal(canAccess(loungeCashier, 'account_requests'), false);
  assert.equal(canAccess(loungeCashier, 'settings_admin'), false);
});

test('Store cashier can access own commissions without gaining all-staff access', () => {
  const storeCashier = { role: 'CASHIER', assignedUnits: ['STORE'], status: 'active' };
  assert.equal(canAccess(storeCashier, 'pos_store'), true);
  assert.equal(canAccess(storeCashier, 'commissions_own'), true);
  assert.equal(canAccess(storeCashier, 'commissions_all'), false);
  assert.equal(canAccessRoute(storeCashier, '/commissions'), true);
});

test('CASHIER_CARWASH accesses carwash POS and commissions only', () => {
  const cwCashier = { role: 'CASHIER', assignedUnits: ['CARWASH'], status: 'active' };
  assert.equal(canAccess(cwCashier, 'pos_carwash'), true);
  assert.equal(canAccess(cwCashier, 'pos_lounge'), false);
  assert.equal(canAccess(cwCashier, 'commissions_all'), false);
  assert.equal(canAccess(cwCashier, 'commissions_own'), true);
  assert.equal(canAccessRoute(cwCashier, '/commissions'), true);
  assert.equal(canAccess(cwCashier, 'finance'), false);
  assert.equal(canAccess(cwCashier, 'kds'), false);
});

test('ATTENDANT sees own commission only; KITCHEN sees KDS and own settings only', () => {
  const att = { role: 'ATTENDANT', status: 'active' };
  assert.equal(canAccess(att, 'commissions_own'), true);
  assert.equal(canAccess(att, 'commissions_all'), false);
  assert.equal(canAccessRoute(att, '/commissions'), true);
  assert.equal(canAccessRoute(att, '/finance'), false);
  assert.equal(canAccessRoute(att, '/staff'), false);

  const kit = { role: 'KITCHEN', status: 'active' };
  assert.equal(canAccess(kit, 'kds'), true);
  assert.equal(canAccess(kit, 'settings'), true);
  assert.equal(canAccess(kit, 'dashboard'), false);
  assert.equal(getFirstAllowedRoute(kit), '/kds');
});

test('every declared role resolves cleanly and has at least one allowed route', () => {
  for (const role of APP_ROLES) {
    const subj = role === 'CASHIER_CARWASH'
      ? { role: 'CASHIER', assignedUnits: ['CARWASH'], status: 'active' }
      : { role, status: 'active' };
    assert.ok(getFirstAllowedRoute(subj), `Role ${role} should have a safe home route`);
  }
});

test('active ADMIN, SUPER_ADMIN and MANAGER profiles qualify for full dashboard period access', () => {
  assert.equal(isFullAdmin({ role: 'ADMIN', status: 'active' }), true);
  assert.equal(isFullAdmin({ role: 'SUPER_ADMIN', status: 'active' }), true);
  assert.equal(isFullAdmin({ role: 'CASHIER', status: 'active' }), false);
  assert.equal(isFullAdmin({ role: 'MANAGER', status: 'active' }), true);
  assert.equal(isFullAdmin({ role: 'ADMIN', approvalStatus: 'pending' }), false);
  assert.equal(isFullAdmin({ role: 'ADMIN', disabled: true }), false);
});


test('MANAGER has the same feature and route access as ADMIN, but blocked manager accounts remain denied', () => {
  const admin = { role: 'ADMIN', status: 'active' };
  const manager = { role: 'MANAGER', status: 'active' };
  for (const feature of FEATURE_KEYS) {
    assert.equal(canAccess(manager, feature), canAccess(admin, feature), `Manager mismatch for ${feature}`);
  }
  for (const route of ['/dashboard', '/sales', '/reports', '/finance', '/payroll', '/inventory', '/commissions', '/staff', '/access-matrix', '/roles', '/branches', '/settings']) {
    assert.equal(canAccessRoute(manager, route), canAccessRoute(admin, route), `Manager route mismatch for ${route}`);
  }
  assert.equal(canAccess({ role: 'MANAGER', status: 'suspended' }, 'settings_admin'), false);
  assert.equal(canAccess({ role: 'MANAGER', approvalStatus: 'pending' }, 'settings_admin'), false);
  assert.equal(canAccess({ role: 'MANAGER', disabled: true }, 'settings_admin'), false);
});
