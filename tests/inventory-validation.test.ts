import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractStoragePathFromPublicUrl,
  hasValidImageMagicBytes,
  sanitiseStorageKey,
  validateProductUpdate,
  validateStockAdjustment,
} from '../src/lib/inventory-validation.ts';

test('validates image magic bytes strictly for JPG, PNG, and WebP', () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const fake = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);

  assert.equal(hasValidImageMagicBytes(jpg, 'image/jpeg'), true);
  assert.equal(hasValidImageMagicBytes(png, 'image/png'), true);
  assert.equal(hasValidImageMagicBytes(webp, 'image/webp'), true);
  assert.equal(hasValidImageMagicBytes(fake, 'image/jpeg'), false);
  assert.equal(hasValidImageMagicBytes(jpg, 'image/png'), false);
});

test('sanitises storage keys and extracts bucket paths safely', () => {
  const key = sanitiseStorageKey('../../../Evil File (1).PNG', 'STORE', 'image/png', 'abc123');
  assert.equal(key, 'products/store/evil-file-1-abc123.png');

  const url = 'https://example.supabase.co/storage/v1/object/public/public-assets/products/store/item-1.webp?t=123';
  assert.equal(extractStoragePathFromPublicUrl(url), 'products/store/item-1.webp');
  assert.equal(extractStoragePathFromPublicUrl('https://other.example/foo.jpg'), null);
});

test('product edits accept valid stock quantities and reject invalid quantities', () => {
  const valid = validateProductUpdate({
    id: 'p-stock',
    name: 'Test Product',
    unit: 'STORE',
    price: 100,
    stock_level: 24,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) assert.equal(valid.data.stock_level, 24);

  assert.equal(validateProductUpdate({
    id: 'p-stock',
    name: 'Test Product',
    unit: 'STORE',
    price: 100,
    stock_level: -1,
  }).ok, false);

  assert.equal(validateProductUpdate({
    id: 'p-stock',
    name: 'Test Product',
    unit: 'STORE',
    price: 100,
    stock_level: 1_000_001,
  }).ok, false);

  assert.equal(validateProductUpdate({
    id: 'p-service',
    name: 'Normal Wash',
    unit: 'CARWASH',
    price: 300,
    stock_level: 5,
  }).ok, false);

  const legacy = validateProductUpdate({
    id: 'p-stock',
    name: 'Test Product',
    unit: 'STORE',
    price: 100,
  });
  assert.equal(legacy.ok, true);
  if (legacy.ok) assert.equal(legacy.data.stock_level, undefined);
});

test('stock adjustment requires reason on reductions and blocks negative stock', () => {
  assert.equal(validateStockAdjustment({ currentStock: 5, delta: -1, reason: '' }).ok, false);
  assert.equal(validateStockAdjustment({ currentStock: 2, delta: -3, reason: 'Damaged' }).ok, false);

  const dec = validateStockAdjustment({ currentStock: 5, delta: -2, reason: 'Damaged' });
  assert.equal(dec.ok, true);
  if (dec.ok) {
    assert.equal(dec.newStock, 3);
    assert.equal(dec.reason, 'Damaged');
  }

  const inc = validateStockAdjustment({ currentStock: 5, delta: 4 });
  assert.equal(inc.ok, true);
  if (inc.ok) assert.equal(inc.newStock, 9);
});

test('product update validation rejects bad prices or missing name', () => {
  assert.equal(validateProductUpdate({ id: 'p1', name: '', unit: 'STORE', price: 100 }).ok, false);
  assert.equal(validateProductUpdate({ id: 'p1', name: 'Wax', unit: 'STORE', price: -5 }).ok, false);
  assert.equal(validateProductUpdate({ id: 'p1', name: 'Wax', unit: 'BAD', price: 100 }).ok, false);

  const ok = validateProductUpdate({
    id: 'p1',
    name: '  Car Wax  ',
    category: 'Car Care',
    unit: 'store',
    price: 450,
    cost_price: 250,
    min_stock: 5,
    barcode: '12345',
    archived: false,
    image_url: null,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.name, 'Car Wax');
    assert.equal(ok.data.unit, 'STORE');
  }
});
