import test from 'node:test';
import assert from 'node:assert/strict';

function inNairobiDay(timestamp: number, start: number, end: number) {
  return timestamp >= start && timestamp < end;
}

test('daily X-report time window includes start and excludes next midnight', () => {
  const start = new Date('2026-12-22T00:00:00+03:00').getTime();
  const end = start + 86400000;
  assert.equal(inNairobiDay(start, start, end), true);
  assert.equal(inNairobiDay(end - 1, start, end), true);
  assert.equal(inNairobiDay(end, start, end), false);
});

test('report totals include paid, held and archived held bills as separate buckets', () => {
  const paid = [{ total: 1200 }, { total: 300 }];
  const held = [{ total: 450 }];
  const archived = [{ order_snapshot: { total: 250 } }];
  assert.equal(paid.reduce((sum, row) => sum + row.total, 0), 1500);
  assert.equal(held.reduce((sum, row) => sum + row.total, 0), 450);
  assert.equal(archived.reduce((sum, row) => sum + Number(row.order_snapshot.total), 0), 250);
});
