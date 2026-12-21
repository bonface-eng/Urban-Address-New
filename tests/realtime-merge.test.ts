import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeRealtimeRow } from '../src/lib/realtime-merge.ts';

test('mergeRealtimeRow handles INSERT without duplicating existing rows', () => {
  const initial = [{ id: '1', name: 'Soap', price: 100 }];
  const afterInsert = mergeRealtimeRow(
    initial,
    { eventType: 'INSERT', new: { id: '2', name: 'Wax', price: 300 } },
    { prependOnInsert: true },
  );
  assert.equal(afterInsert.length, 2);
  assert.equal(afterInsert[0].id, '2');

  // Replaying same INSERT updates cleanly instead of duplicating
  const replayed = mergeRealtimeRow(afterInsert, {
    eventType: 'INSERT',
    new: { id: '2', name: 'Wax Pro', price: 350 },
  });
  assert.equal(replayed.length, 2);
  assert.equal(replayed.find((r) => r.id === '2')?.price, 350);
});

test('mergeRealtimeRow merges partial UPDATE fields and preserves sort order', () => {
  const initial = [
    { id: '1', name: 'Zebra', price: 100, stock: 5 },
    { id: '2', name: 'Apple', price: 200, stock: 10 },
  ];
  const updated = mergeRealtimeRow(
    initial,
    { eventType: 'UPDATE', new: { id: '1', stock: 3 } },
    { sortFn: (a, b) => a.name.localeCompare(b.name) },
  );
  assert.equal(updated[0].id, '2');
  assert.equal(updated[1].id, '1');
  assert.equal(updated[1].price, 100);
  assert.equal(updated[1].stock, 3);
});

test('mergeRealtimeRow removes rows on DELETE safely', () => {
  const initial = [
    { id: '1', name: 'A' },
    { id: '2', name: 'B' },
  ];
  const deleted = mergeRealtimeRow(initial, { eventType: 'DELETE', old: { id: '1' } });
  assert.deepEqual(deleted, [{ id: '2', name: 'B' }]);

  const noop = mergeRealtimeRow(deleted, { eventType: 'DELETE', old: {} });
  assert.deepEqual(noop, [{ id: '2', name: 'B' }]);
});
