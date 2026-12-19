import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCommissionsCsv, buildCommissionsSummary } from '../src/lib/commissions-engine.ts';

test('sums breakdown rows exactly to table totals for 3 attendants and excludes duplicates & pending review', () => {
  const result = buildCommissionsSummary({
    staff: [
      { id: 'att-1', display_name: 'Alice', email: 'alice@example.com' },
      { id: 'att-2', display_name: 'Brian', email: 'brian@example.com' },
      { id: 'att-3', display_name: 'Charles', email: 'charles@example.com' },
    ],
    ledger: [
      { id: 'l1', ticket_id: 'ord-1', attendant_id: 'att-1', attendant_name: 'Alice', service_name: 'Normal Wash', base_amount: 300, rate: 30, commission_amount: 90, status: 'POSTED', entry_type: 'EARNED', created_at: '2026-12-19T08:00:00Z' },
      // Duplicate row by id (must be ignored)
      { id: 'l1', ticket_id: 'ord-1', attendant_id: 'att-1', attendant_name: 'Alice', service_name: 'Normal Wash', base_amount: 300, rate: 30, commission_amount: 90, status: 'POSTED', entry_type: 'EARNED', created_at: '2026-12-19T08:00:00Z' },
      // Pending review (excluded from earned)
      { id: 'l2', ticket_id: 'ord-2', attendant_id: 'att-1', attendant_name: 'Alice', service_name: 'Buffing', base_amount: 1000, rate: 30, commission_amount: 300, status: 'PENDING_REVIEW', entry_type: 'EARNED', created_at: '2026-12-19T09:00:00Z' },
      // Brian: earned 150 minus 30 reversal = 120
      { id: 'l3', ticket_id: 'ord-3', attendant_id: 'att-2', attendant_name: 'Brian', service_name: 'Steam Wash', base_amount: 500, rate: 30, commission_amount: 150, status: 'POSTED', entry_type: 'EARNED', created_at: '2026-12-19T10:00:00Z' },
      { id: 'l4', ticket_id: 'ord-3', attendant_id: 'att-2', attendant_name: 'Brian', service_name: 'Steam Wash', base_amount: 100, rate: 30, commission_amount: -30, status: 'POSTED', entry_type: 'REVERSAL', created_at: '2026-12-19T10:15:00Z' },
      // Charles: motorbike KES 100 at 30% = 30
      { id: 'l5', ticket_id: 'ord-4', attendant_id: 'att-3', attendant_name: 'Charles', service_name: 'MOTORBIKE', base_amount: 100, rate: 30, commission_amount: 30, status: 'POSTED', entry_type: 'EARNED', created_at: '2026-12-19T11:00:00Z' },
    ],
    jobs: [
      { id: 'j1', order_id: 'ord-1', attendant_id: 'att-1', service: 'Normal Wash', price: 300, tip: 50, status: 'COMPLETED', timestamp_ms: Date.parse('2026-12-19T08:00:00Z') },
      // Duplicate job for same order+service (must not double count)
      { id: 'j1b', order_id: 'ord-1', attendant_id: 'att-1', service: 'Normal Wash', price: 300, tip: 50, status: 'COMPLETED', timestamp_ms: Date.parse('2026-12-19T08:00:00Z') },
      // Non-completed job (excluded)
      { id: 'j2', order_id: 'ord-5', attendant_id: 'att-1', service: 'Engine Wash', price: 300, tip: 20, status: 'QUEUED', timestamp_ms: Date.parse('2026-12-19T08:30:00Z') },
      { id: 'j3', order_id: 'ord-3', attendant_id: 'att-2', service: 'Steam Wash', price: 500, tip: 100, status: 'COMPLETED', timestamp_ms: Date.parse('2026-12-19T10:00:00Z') },
      { id: 'j4', order_id: 'ord-4', attendant_id: 'att-3', service: 'MOTORBIKE', vehicle_make: 'MOTORBIKE', price: 100, tip: 0, status: 'COMPLETED', timestamp_ms: Date.parse('2026-12-19T11:00:00Z') },
    ],
  });

  assert.equal(result.rows.length, 3);
  for (const row of result.rows) {
    const detailComm = Math.round(row.details.reduce((s, d) => s + d.commissionEarned * 100, 0)) / 100;
    const detailTips = Math.round(row.details.reduce((s, d) => s + d.tipEarned * 100, 0)) / 100;
    assert.equal(detailComm, row.commission);
    assert.equal(detailTips, row.tips);
    assert.equal(Math.round((row.commission + row.tips) * 100) / 100, row.totalPay);
  }

  const alice = result.rows.find((r) => r.attendantId === 'att-1')!;
  const brian = result.rows.find((r) => r.attendantId === 'att-2')!;
  const charles = result.rows.find((r) => r.attendantId === 'att-3')!;

  assert.equal(alice.commission, 90);
  assert.equal(alice.tips, 50);
  assert.equal(alice.totalPay, 140);
  assert.equal(alice.pendingReviewCount, 1);
  assert.equal(brian.commission, 120);
  assert.equal(brian.tips, 100);
  assert.equal(brian.totalPay, 220);
  assert.equal(charles.commission, 30);
  assert.equal(charles.totalPay, 30);
  assert.equal(charles.details[0]?.vehicleType, 'Motorbike');

  assert.equal(result.totals.revenue, 900);
  assert.equal(result.totals.commission, 240);
  assert.equal(result.totals.tips, 150);
  assert.equal(result.totals.payVolume, 390);
  assert.equal(result.totals.pendingReviewCount, 1);
  assert.equal(result.mismatchNote, null);
});

test('flags mismatch note when Pay Volume exceeds Revenue', () => {
  const result = buildCommissionsSummary({
    staff: [{ id: 'att-1', display_name: 'Alice', email: 'alice@example.com' }],
    ledger: [
      { id: 'l1', ticket_id: 'old-ord', attendant_id: 'att-1', service_name: 'Full Wash', commission_amount: 1200, status: 'POSTED', entry_type: 'EARNED', created_at: '2026-12-19T08:00:00Z' },
    ],
    jobs: [],
  });
  assert.equal(result.totals.revenue, 0);
  assert.equal(result.totals.payVolume, 1200);
  assert.ok(result.mismatchNote);
});

test('CSV export respects filtered rows and headers', () => {
  const csv = buildCommissionsCsv(
    [{
      attendantId: 'att-1',
      displayName: 'Alice',
      email: 'alice@example.com',
      accountStatus: 'Active',
      revenue: 300,
      commission: 90,
      tips: 50,
      totalPay: 140,
      jobCount: 1,
      pendingReviewCount: 0,
      details: [],
    }],
    'This Month',
  );
  assert.ok(csv.includes('"Attendant","Email","Period"'));
  assert.ok(csv.includes('"Alice","alice@example.com","This Month","1","300.00","90.00","50.00","140.00","Active"'));
});
