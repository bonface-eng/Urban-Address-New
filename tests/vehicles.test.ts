import test from 'node:test';
import assert from 'node:assert/strict';
import { isMotorbikeService } from '../src/lib/vehicles.ts';
import { calculateCarwashCommissions } from '../src/lib/carwash-commission.ts';

test('isMotorbikeService matches MOTORBIKE seed record and excludes car/carpet services', () => {
  assert.equal(isMotorbikeService({ name: 'MOTORBIKE', category: 'Wash' }), true);
  assert.equal(isMotorbikeService({ name: 'Motorcycle Wash', category: 'Wash' }), true);
  assert.equal(isMotorbikeService({ name: 'Normal Wash Salon', category: 'Wash' }), false);
  assert.equal(isMotorbikeService({ name: 'CARPET 6*9', category: 'Carpets and Rugs' }), false);
});

test('motorbike service uses standard configured commission percentage (e.g. 30% of KES 100 = KES 30)', () => {
  const calc = calculateCarwashCommissions(
    [{ lineItemId: 'line-1', serviceName: 'MOTORBIKE', price: 100, quantity: 1, ratePercent: 30 }],
    100,
  );
  assert.equal(calc.total, 30);
  assert.equal(calc.lines[0].baseAmount, 100);
  assert.equal(calc.lines[0].commissionAmount, 30);
});
