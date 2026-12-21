-- =============================================================================
-- REVIEWABLE INVENTORY & MOTORBIKE RECOVERY SQL (DO NOT RUN WITHOUT BACKUP!)
-- File: supabase/recovery/20261219000003_inventory_recovery.sql
-- Batch marker: RECOVERY_BATCH_20261219
--
-- SAFETY GUARANTEES:
--   1. INSERT ONLY missing items (never UPDATE, never DELETE, never overwrite
--      existing prices, cost prices, stock levels, or images).
--   2. Safe to re-run (idempotent via NOT EXISTS matching barcode OR
--      normalised name + unit).
--   3. Negative seed stock levels (14 items) are clamped to 0 and listed in
--      20261219000003_inventory_conflicts_report.md for manual review.
--   4. Corrupted Excel scientific-notation barcodes (174 items) are set to NULL
--      so they can be re-scanned cleanly.
--   5. MOTORBIKE service (CARWASH, Wash, KES 100, default 30% commission —
--      confirm rate with owner) is included in both carwash_services and
--      inventory (if absent).
--
-- RUN ORDER:
--   (a) Take a full Supabase backup first.
--   (b) Apply migrations 20261219000001 and 20261219000002.
--   (c) Run this file in Supabase SQL Editor.
--   (d) Review inserted count via SELECT count(*) FROM public.inventory
--       WHERE source_ref LIKE 'RECOVERY_BATCH_20261219:%';
-- =============================================================================

BEGIN;

-- 1. Ensure MOTORBIKE service exists in public.carwash_services (KES 100, 30% default — confirm with owner)
INSERT INTO public.carwash_services (
  id, name, category, pricing_type, currency, price, is_active, sort_order, commission, service_type
)
SELECT
  'wash-motorbike-100', 'MOTORBIKE', 'Wash', 'fixed', 'KES', 100, true, 15, 30, 'vehicle'
WHERE NOT EXISTS (
  SELECT 1 FROM public.carwash_services
  WHERE name ILIKE '%motorbike%' OR name ILIKE '%motorcycle%'
)
ON CONFLICT (id) DO NOTHING;

-- 2. Insert missing products & services into public.inventory (495 deduplicated unique candidates)
INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Carta Blanca 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:X8OPri8903PSHHzfawRJ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Carta Blanca 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  '4th Street Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1600, 0, 6,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:8xZdZzkxNxHlfkWVVaWP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('4th Street Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'African tea', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 39,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:KQoKuUlwYl5q0KpSgY2j'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('African tea'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'All Season whiskey 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2400, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Xs5pgQcyK22Gb8O34NIk'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('All Season whiskey 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Amarula 1ltr', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3200, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:DKJLPfoShCvMIChIWKIi'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Amarula 1ltr'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Amarula 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2800, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2tXJZ6nTohP4rRUIfLfZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Amarula 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Asconi Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2700, 0, 8,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:d4nvzD2SYv2PS05K2HMl'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Asconi Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Asconi Strawberry', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2450, 0, 2,
  2, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:iKo7MHC5qUP6WHQFYIYI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Asconi Strawberry'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Asconi White 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2800, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:cPAE5Ex6H5XThZ72KE8x'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Asconi White 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ASTRAL TEQUILA 700ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:JMuHux8LqFC89fUxctym'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ASTRAL TEQUILA 700ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Bacardi cata Blanka 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:aBALv64buNMhChV4l4zr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Bacardi cata Blanka 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Bacardi TOT', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 5,
  15, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:aLzgz5e8RihQRp8JbzYN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Bacardi TOT'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Baileys 375 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:sphFy09gkA0TbJVABQsN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Baileys 375 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'BAILEYS CREAM 750ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2700, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:nfedAubaAj0dUG68F2IE'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('BAILEYS CREAM 750ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Ballantines 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4400, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:iKLZPZLLIfXzWkTACoKY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Ballantines 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Ballantines 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ORyqBU0qFXDwQofERAlt'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Ballantines 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Balozi Lager', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 10,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:twcJBn1Pf5tK2FtW85gl'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Balozi Lager'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Balozi LAGER CAN  500ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 92,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:9xVmbh8zbj3l0fQotQKy'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Balozi LAGER CAN  500ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Beef 1/2 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 600, 0, 16,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ZPI4CPnGj1dlzHEUowhL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Beef 1/2 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Beef 1/4 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 9,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2uRF7MJ2ABRBjU6TS1Xr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Beef 1/4 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Beef 1KG (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1200, 0, 25,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:lHW32hbNjZtMfr6RrOSv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Beef 1KG (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Beef 3/4 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 900, 0, 10,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:bXqmEl41NXJ4AczBWL98'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Beef 3/4 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Beef Burger', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 8,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:qzAtCKFF6WguNPXwNGdF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Beef Burger'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'BEST CREAMS', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2300, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:yncLItJrrIbYWDKYhBpQ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('BEST CREAMS'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'black & white 1 l', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2700, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:7z1dBwEmNtlhhUYsSyRA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('black & white 1 l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Black & White 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  '50196081', 2000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:JiVmVn4Qp0UniYhFsi7n'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    ('50196081' IS NOT NULL AND existing.barcode = '50196081')
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Black & White 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'black cofee', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 20,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:O5BKxeiJyDls2rw0Vr8p'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('black cofee'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Black Ice', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 75,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:kEE2hDvErj70eTuAMbYF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Black Ice'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Black Label TOT', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 0,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:zJqs7ByWZghUSqVSCDoI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Black Label TOT'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Black milo', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 10,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:hGwWjK7M2THcgFqXKCDL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Black milo'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Black tea', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:PawP0r8pef8q7FuLv3Z4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Black tea'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Bombay saphire 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:zq6KNU4dL8YjJsS9i7ik'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Bombay saphire 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Bond 7 350 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1100, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:vdHiD2Zzu4yxTB1VY66H'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Bond 7 350 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Bond 7 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2500, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:sFpLuww2ns1iUkFXgbJ2'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Bond 7 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Cabbage', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 50, 0, 10,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Ulkajj273rkla7QJmOTm'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Cabbage'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CAMINO CLEAR 750ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:iu9UOPElafAAwvgxfg1C'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CAMINO CLEAR 750ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'camino clear tot', 'Other', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:dOhLnyBwOArvkcrKwcUF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('camino clear tot'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Camino Gold 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:siMvNwnrQrKGs7susoCb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Camino Gold 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Camino Gold Tot', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 9,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:pefy6BUfse9SGPpucDVY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Camino Gold Tot'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CAPRICE ASSORTED 1L', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:YPDSZNStUSk4a77RFeYY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CAPRICE ASSORTED 1L'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Captain Morgan 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1800, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:aQMAkC7ht9bOwA7NnEdP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Captain Morgan 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Captain Morgan Pit', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1800, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:jcZHId7VZbcWROQsKBed'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Captain Morgan Pit'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Cellar Cask Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:zJgDaBhnhKnDwMoH2XD3'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Cellar Cask Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Cellar cask white 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:oA37uxCr0gQJp57hJfLF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Cellar cask white 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Broiler 1/2', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 500, 0, 18,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:iB7elab52rLqnBqCKxJq'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Broiler 1/2'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Broiler 1/4', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 14,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:FQLrMoxg5cnL6PuyvkOY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Broiler 1/4'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Broiler 3/4', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 750, 0, 30,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:s29F7ENanQZu9R67e2DN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Broiler 3/4'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Broiler Full', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1000, 0, 27,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:kaGECkwwnE2URJMQLhVi'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Broiler Full'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Kienyeji 1/2', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 800, 0, 4,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:pgusSJG8voU1HYnpsWKG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Kienyeji 1/2'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Kienyeji 1/4', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 400, 0, 17,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:s6Mrl2BU9yruI88Q9Bdb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Kienyeji 1/4'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Kienyeji 3/4', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1200, 0, 10,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:OJkg0kIlx0mjInLhk4Yk'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Kienyeji 3/4'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken Kienyeji Full', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1800, 0, 27,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:syCHDpiobB1Anrn9NjHb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken Kienyeji Full'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chicken wings 6pcs', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 30,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:uBn2jcRG8W90pmAWNWr9'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chicken wings 6pcs'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chips masala', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:7pWf3pF6vrYgySdPz5z6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chips masala'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chips plain', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 9,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ASMakx2lB5k6OPQ0Zdk8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chips plain'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Chips quisinne', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:mnKYpKDE675B9PhIpLGY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Chips quisinne'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Choma sausage', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 50,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:eepSQzTBfDgisGcRtXo0'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Choma sausage'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CHOMA SAUSAGE SPECIAL', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 100,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:PJfz47vBrCtOfECAHEsd'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CHOMA SAUSAGE SPECIAL'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Coffee black', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:RaXH6CdPBpax2O1regjE'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Coffee black'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Corona Extra', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 400, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:jX6BSxYFs1P78wAJpR8b'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Corona Extra'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Dawa', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 5,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2Mno0mSjoBrMYHyMcQeF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Dawa'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Dawa with extra honey', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:9UQZsZPLZg06PalG4BFl'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Dawa with extra honey'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Delmonte Juice', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 9,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:poVxmxBsyhIWFI0PYCTG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Delmonte Juice'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Desperados', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 400, 0, 6,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:tiKDaV9T6u75xhuC3yum'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Desperados'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Don Julio', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 13500, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:rxx8h5oSGOCBgEiHzBcM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Don Julio'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Drostdy Hof Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:F1MVSOcRCFPTQilh5zjb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Drostdy Hof Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Drostdy Hof White 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:oNiILzCVz2tInRGU5BvV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Drostdy Hof White 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'drostdy holf wine per glass', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 7,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:voM2oz4mYiah7TZrAstv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('drostdy holf wine per glass'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dubhill double  switch', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 30, 0, 181,
  50, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:MensQlkldI0eBR0AgAw8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dubhill double  switch'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Dunhill 1s', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 60, 0, 0,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:uqdQF035x2oLVbIV8091'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Dunhill 1s'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Dunhill Cigaretes Packet', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 600, 0, 16,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:D6n9rv0aKDPkG8grfx4k'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Dunhill Cigaretes Packet'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dunhill single switch', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 30, 0, 298,
  25, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Cfz5WNgU2yNLxVyhhHf3'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dunhill single switch'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Eggs scrambled', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 5,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ZiqutAx2CVCyFxhMqSrv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Eggs scrambled'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Famous GROUSE 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2600, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:b5pdzcOKPSgaKSVgTEfw'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Famous GROUSE 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Fish Whole Tilapia', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 700, 0, 20,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:RSqjs2bjG1lJo7BlGO4s'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Fish Whole Tilapia'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Four Cousins Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1800, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:fUBRBmUI0nZXVWvItlNp'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Four Cousins Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Four Cousins White 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1800, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:rZ3u2Q7loztP9LITz0Sz'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Four Cousins White 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'FOUTH Street White 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1600, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:PW2REkacyKPh3MBir47i'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('FOUTH Street White 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'FOUTH STREET WHITE WINE PER GLASS', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 1,
  4, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:nlvDB1o5dQ7BaO3tETbl'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('FOUTH STREET WHITE WINE PER GLASS'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'FRIED EGG', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 50, 0, 125,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2toIxYznSpGnW9sDjfMp'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('FRIED EGG'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Frontera Chardy 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3300, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:S3zip4pJxvujb1bcCIEv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Frontera Chardy 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Frontera Harvest 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3300, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:etxg5TO1WF97E07RQc0I'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Frontera Harvest 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Frontera Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:YWHF8NV525QUFNCze76Q'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Frontera Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gilbeys 325 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1100, 0, 7,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:9geb5R0otjuJ03GsgWED'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gilbeys 325 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gilbeys Gin 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2200, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:MZ2dtpaN43YsGevVvgye'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gilbeys Gin 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gilbeys Gin Tot', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 7,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:n4D7NaVrp4BMAPtcEkLD'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gilbeys Gin Tot'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gilbeys TOT', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 0,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:OOFhyWqOEOWKZ2wO7c8U'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gilbeys TOT'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Glen Fiddich 12yrs', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 7500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:gUTU0fdNAh5p1tBA7E5Y'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Glen Fiddich 12yrs'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Glen Fiddich 15yrs', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 12500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:j45yNVVTO4GK1X6AyZ6N'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Glen Fiddich 15yrs'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Glen Fiddich 18yrs', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 17000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:KlWkeECva8pOUSYp0eBY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Glen Fiddich 18yrs'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'GORDON DRY GN 350ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1100, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:5KKS7Zk0TIOVfOU28iLB'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('GORDON DRY GN 350ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gordons Dry Gin 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3800, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:PNXtneQLSdhtqdtOwFB0'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gordons Dry Gin 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gordons Dry Gin 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:hZZgSN3CNQPxojPophX5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gordons Dry Gin 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gordons Gin & Tonic', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 11,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:9eoZBPozVgGeyvNrejDy'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gordons Gin & Tonic'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gordons Pink', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 7,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:PaDmQWdTjYfoYoJc58eI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gordons Pink'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Gordons Pink 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:yIdugVnbphnPt0eLUCMY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Gordons Pink 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Grant''s 350 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1500, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:b9wPfeGAnMkvOFWcco6r'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Grant''s 350 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Grant''s 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2800, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Y5Bf69HhcYLVXcGLENZC'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Grant''s 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'GRANTS 1 L', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:0pORiMk2MZQ1P1QJcCAI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('GRANTS 1 L'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Guinness', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:p2QfP4hol1nQhmc9jWml'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Guinness'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Guinness CAN', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Mf4uYznz6vrajUdpKDYA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Guinness CAN'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Heineken Bottle', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 11,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Fa1lsstJFOTRqCpW15Dx'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Heineken Bottle'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Heineken Can', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 400, 0, 47,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:hCDkYXjVwPjiRpTrsMek'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Heineken Can'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hennessey vs 1ltr', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 10000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:yzRBKV6CdaVhlowtKsF4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hennessey vs 1ltr'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hennessey vs 700ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 7500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:0d1qvGMMVW6pjIH5IOIN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hennessey vs 700ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hennessy 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 13000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:BjiKKsI6oakiOpuAqd6Q'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hennessy 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hennessy special edition LeBron 700ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 8000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:xpSOvGLm7e1AZjcQ59r8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hennessy special edition LeBron 700ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hennessy vsop 700ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 13500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:yYR9h3BtHYQKF4YwoLTr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hennessy vsop 700ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'HONEY 25GRAMS', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 30, 0, 40,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:bDdpCMwIFx92KRDKEX8Y'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('HONEY 25GRAMS'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hot dogs', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 30,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:8UQ6UhLN2198zzKIykBu'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hot dogs'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hunters Choice 375 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 900, 0, 7,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:epGRQMFFEGS860KrOAYK'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hunters Choice 375 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'HUNTERS CHOICE 750 ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1500, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:czF2IGbelZPHehzvyQDv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('HUNTERS CHOICE 750 ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hunters Dry', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:F9DbcweG2nVBIp2QoW9E'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hunters Dry'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Hunters Gold', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 21,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:zFeXnm4N7PRXncxJdLs6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Hunters Gold'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.D 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 6000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:6P2ghxdh7aqzQuCPO7bM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.D 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.D 375 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:W6xe8hhtSkdsC1K02N2q'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.D 375 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.D Fire 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2P3gRtc3HAFcwOodji6u'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.D Fire 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.D Honey 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 6000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:VMRNAjjhBEawkCm5UhRk'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.D Honey 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.W Black 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 6500, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:H6ACeylNNlbCmT5SmIcQ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.W Black 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.W Black 375 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1700, 0, 6,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:YTTwmpJKtEwbXfYWdgK2'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.W Black 375 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.W Double Black 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 9000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:g5tH0NmCOIdL0u7VIEE3'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.W Double Black 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.W Green Label 700 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 10000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:8S2amEMPDNIhHBnumhIT'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.W Green Label 700 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.W RED 350ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1700, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:o9ew2a2AGup2Aut7BFyv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.W RED 350ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'J.W Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:60Y4xSpMar2PufIvZCu2'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('J.W Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jack Daniels 1 L', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 6000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:UGKtMLOqTW9vULBboau2'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jack Daniels 1 L'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'JACK DANIELS 375ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:N3K1koCATIdhKn6Jd1DP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('JACK DANIELS 375ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jack Daniels 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4500, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:WXxmkGRdNGtjPJvhlek0'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jack Daniels 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jack daniels Tot', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 0,
  15, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:cztcZBWA3JTAOxKHkC3Q'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jack daniels Tot'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'JÃ¤germeister 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 6000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:d1sJic9bzrc1WGV9JQB6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('JÃ¤germeister 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'JÃ¤germeister 700 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:EYESUHLNnNoV8DSPllL7'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('JÃ¤germeister 700 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'jagger meister tot', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 0,
  15, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:0o6P5FPgVC0NQxvKqsB7'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('jagger meister tot'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'JAGGMISTER 1L', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 6000, 0, 1,
  3, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:b3bRL4y2SMipuIoDnEOk'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('JAGGMISTER 1L'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jaggmister 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:BiZ70gJe6o3PNsw28P0A'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jaggmister 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jameson 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 5000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:0uinh0w2ANMzvyMXTYS5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jameson 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jameson 350 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2200, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:FQq0x97tLNMsD8WYy2KK'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jameson 350 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jameson 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3800, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ihNWAyzUtSGrblSo11rH'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jameson 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jameson black Barrel 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 5500, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:As4TZDwNnVPXsgKpetm5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jameson black Barrel 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jim Beam 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:y5gh9fzaR3uPoLhm7TkK'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jim Beam 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jim beam honey 1ltr', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:SY5gghl0j2o6klkAJjg2'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jim beam honey 1ltr'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jinro 350ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 400, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:rVcvwInGtZg55jyLAWlG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jinro 350ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'John Bar Black 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3400, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:epEfNUilGFwc4PWvui8i'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('John Bar Black 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'John Bar Black 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2700, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Q9j1IpCb0DFFXMV85Dlm'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('John Bar Black 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'John Bar Red 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3300, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ccP3rCeHoRK0NXKOqnG4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('John Bar Red 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'John Bar Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2700, 0, 6,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:jhB7NNN7uzYz7vfsxHI5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('John Bar Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Johnnie Walker 375ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2700, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:VJ5dsMTO4xwesjBQVYj9'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Johnnie Walker 375ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Johnnie walker Black 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 5000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:1BLdINecvUR00MbXbqqR'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Johnnie walker Black 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Johnnie walker blonde 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:GAiNxXwUiNCsOJFDwfcb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Johnnie walker blonde 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Johnnie Walker Red 375 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2700, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:sY9kXPjCVyUJTdCXQXjD'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Johnnie Walker Red 375 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'JOSE CUERVO GOLD 1L', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:AXKWlsDIfLMNTdEyuXgp'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('JOSE CUERVO GOLD 1L'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jose Cuervo GOLD 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3800, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:TGGmXkeiEApVcWDSF3fy'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jose Cuervo GOLD 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jose Cuervo SILVER 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:PGoLsP8t5q2SrmFkp8pF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jose Cuervo SILVER 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'jose cuevo silver 1L', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4500, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:5yeHQTm3T6NcOudxJtA6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('jose cuevo silver 1L'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Jose Quavo GOLD TOT', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 0,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:yzXkBiw4dZySqn525RL5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Jose Quavo GOLD TOT'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'jose Silver Tot', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 0,
  15, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ohY1mWXK0ZQlHPf8x7t8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('jose Silver Tot'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'K.O Cider Bottle', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 24,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:6FmhGjkajOdpPfPHI5nv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('K.O Cider Bottle'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'K.O Cider can 330ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 11,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:qG3mLSXsnbucyafztct0'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('K.O Cider can 330ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kachumbari', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 95,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:NLS4WyqwagTTAfcOQ72u'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kachumbari'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Keringet 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 5,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:45SUeGrVCcs4L9ftX5G6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Keringet 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Keringet Sparkling 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 29,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:hrj2n7Xjqb2CHEPYuk7p'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Keringet Sparkling 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kienyeji plain', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 10,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:uMkHJhPzd2xPDbmaqXpV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kienyeji plain'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kienyeji special', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 3,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:r3LDT8nUMVFO9K3fghFy'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kienyeji special'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kizomba 1/2 mutton', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1000, 0, 10,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:WOWilXvGPJQQRG7Qb2aH'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kizomba 1/2 mutton'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kizomba beef 1/2kg', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 800, 0, 10,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:eml8fWjx49SsLUq42332'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kizomba beef 1/2kg'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kizomba beef 1/4', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 500, 0, 10,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:f1ouQdZ994CaHZNkJJiT'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kizomba beef 1/4'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kizomba beef 1kg', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1450, 0, 6,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:yeqQXr9lI1eRkUdm663u'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kizomba beef 1kg'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Kuku Bahati', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 30,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:iCHJajrf7EBMLoZvFSHq'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Kuku Bahati'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Lemonade', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 12,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:FEMvometa1Pmsr2RhcR3'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Lemonade'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Lime Juice', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 2,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:n9TYgzduROFVBcVK5ieh'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Lime Juice'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Malibu 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:OggtTvtiTYsBEILAyKqo'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Malibu 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Malibu 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:lOPXNvnyWUqUhn0RPYan'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Malibu 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Malibu TOT', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 7,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:GkLhqgYYniyzSU5k3peL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Malibu TOT'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'MANAGU', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 29,
  20, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:0zEpXrbJn0SNkTm4BAbD'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('MANAGU'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Manyatta BTL', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 38,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:CNZBy9PGWTvwk7WJ9ZS4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Manyatta BTL'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'MANYATTA CAN 330ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 35,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:wf6erqQlYe65JZbF0E9M'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('MANYATTA CAN 330ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Martell Blue Swift', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 15500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Bbah2EgCaGpBWFpRbRux'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Martell Blue Swift'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Martell V.S 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 11500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:z2Xoyxj92bFwxGSWP9aS'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Martell V.S 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Martell V.S 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 8000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:NVLfiid6UVIC4MGxVWLe'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Martell V.S 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Martell V.S.O.P 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 13500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Ckd0yfQ9W8c8SZuGq8dA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Martell V.S.O.P 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Martell V.Sop 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 12500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:mEGTujh9oEOOlS5UpI4H'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Martell V.Sop 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'MATOKE', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 100,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:jzwBd9qm8HQ40zlHN6WI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('MATOKE'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'milk 500ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 50,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:6ZMj6njMmQxldJawkQy0'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('milk 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Monster Energy DRINK 330ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 17,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:7wfaqGFzx9yqVzIC5iqo'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Monster Energy DRINK 330ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'mucho mas 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:08qrxkD75KEBXqTLbX88'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('mucho mas 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Mucho Mas Red 700 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2800, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:RRSZnOEWv8KVYe1DthUd'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Mucho Mas Red 700 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Mucho Mas SP 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2800, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:qqSJ4EVcV2u1QqJAr8p9'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Mucho Mas SP 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Mushed potatoes', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:efLxnLvd9gjfJHsD44pr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Mushed potatoes'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Mutton 1/2 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 800, 0, 18,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:zjm3HRr5jtnniXKYrjDr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Mutton 1/2 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Mutton 1/4 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 400, 0, 11,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:IcEe1MQPEWuxpVQSWgxG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Mutton 1/4 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Mutton 1KG (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1400, 0, 17,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:QSGlNIVsGl7ZaGPXXPSe'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Mutton 1KG (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Mutton 3/4 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1200, 0, 20,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ZTFhA4oYTQRSgH2TBY6K'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Mutton 3/4 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Pallmall Cigaretes Packet', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 500, 0, 0,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:STGXcW0k9rUXL1DeI4Ha'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Pallmall Cigaretes Packet'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Pilau', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:pdZ2G9bRU5Z6oRwFj0Pp'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Pilau'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Pilsner BTL', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 34,
  25, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:r9NPmMq3OG6eTF8dFx2s'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Pilsner BTL'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'PILSNER CAN 500ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 18,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:UswbaskQBri6hXQvFcTs'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('PILSNER CAN 500ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Plain rice', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 93,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:MAXV2YhGYF8HoOfHw8Yr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Plain rice'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Pork 1/2 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 700, 0, 30,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:oAYWfLeoYUosVOhi6N5H'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Pork 1/2 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Pork 1/4 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 30,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:y1alrkZ1xYQPsC4fdhIT'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Pork 1/4 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Pork 1KG (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1400, 0, 30,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:cvwHd5e4BCfjHtektb4Y'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Pork 1KG (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Pork 3/4 (Dry/Wet)', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1050, 0, 30,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:olRWQOVeSH0PgOqFnNqU'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Pork 3/4 (Dry/Wet)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'POTATO WEDGE', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 98,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:oHxu41S03xKNGHY6MeML'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('POTATO WEDGE'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Potatoe saute', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 28,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:8zf52nXMYCbGqhYnUdn4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Potatoe saute'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Predator', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 22,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:MDM3N2kGt0MvPPYa2GRC'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Predator'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Prosecco', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3100, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:NKuX5niTpAQw4lda4nTW'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Prosecco'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Redbull CAN 250ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  '90162602', 250, 0, 2,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:O6hZFCAhZj2tvhlrlhhR'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    ('90162602' IS NOT NULL AND existing.barcode = '90162602')
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Redbull CAN 250ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'REMY MARTIN', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 13000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:YChFKPxsAQ64XtuW3TqE'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('REMY MARTIN'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Richot 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ocNCkMQwbRKSltSAWVnw'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Richot 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Roast potatoes', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 250, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:bD0KE3n0AkSYF80YnyJ3'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Roast potatoes'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Robertson Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2400, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:DieGLC3CEp8wRehgcuoP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Robertson Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Robertson White 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2400, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:5J6UQ210VoS8JGThV322'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Robertson White 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Rosso Nobile Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2450, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:gyiicDSAHo53oGZx77DJ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Rosso Nobile Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Rosso Nobile White 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2450, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:nSYIDkbDULIIQHrfqzGt'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Rosso Nobile White 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Rothmans 1s', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 35, 0, 9,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:SAH9KM4AsgU8qEdfT4qB'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Rothmans 1s'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Rothmans Cigaretes', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 600, 0, 10,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2mIoc1T172JGYVNHKS3Y'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Rothmans Cigaretes'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'rothmans of london', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 30, 0, 225,
  25, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Z5iJGJSTEZfAEOVugx10'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('rothmans of london'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ROYAL CIRCLE 1L', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Da8Fs7ZhVvjbfILGfUAs'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ROYAL CIRCLE 1L'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Royal Circle 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:8iCS9zSE67vc7wPMaMWB'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Royal Circle 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SAMOSA', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 50, 0, 63,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:sLprIEWM0TNcmt4IrB7a'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SAMOSA'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SAMOSA SPECIAL', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 26,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:oofb0MlY1e8TxueId55w'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SAMOSA SPECIAL'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Sausage', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 50, 0, 64,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:J0E0J5s1SCAEFzBOFAxP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Sausage'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Sausage special', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 96,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:J6F887nIx9EYr3tX6H1v'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Sausage special'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Savanna', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 9,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:vT5gUZUAWLsaomOPxg96'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Savanna'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Scottish Leader 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:GQTroJ8lUZ4K4YxBaE0c'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Scottish Leader 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Sheridans 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 8500, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:1QIpJtylj9V4dPLukAhX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Sheridans 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Sheridans TOT', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 8,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:WzoqiUnUSdhwFIl91Q58'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Sheridans TOT'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Singleton 12yrs', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 9000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:eeFodi2AuJFS3TUwa62y'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Singleton 12yrs'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Singleton 15yrs', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 12000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:bWkPpv5CkNbGQ0CfUDf7'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Singleton 15yrs'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Sminorff red vodka Tot', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 18,
  15, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:txWZ9M4aPTRpU6q3MEUA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Sminorff red vodka Tot'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SMIRNOFF Black Ice B', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 41,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:kYeAnswbUvyMEBAEHRkj'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SMIRNOFF Black Ice B'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SMIRNOFF BLACK ICE CAN 330ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 2,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:oH4NEUEnDa9k1NN34pjF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SMIRNOFF BLACK ICE CAN 330ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SMIRNOFF GUARANA 330ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:GDybNvmWivnE6uhpPIBG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SMIRNOFF GUARANA 330ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SMIRNOFF ICE Pineapple Punch B', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 14,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:cD1bEYVP4Z0eANZTRYUA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SMIRNOFF ICE Pineapple Punch B'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'smirnoff ice raspberry bottle', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 11,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:FEZTJSYI8ppszdzoOh6j'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('smirnoff ice raspberry bottle'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SMIRNOFF ice raspberry CAN', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 8,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:8ufOgbcnv8y3gh0Wtufa'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SMIRNOFF ice raspberry CAN'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SMIRNOFF PINEAPPLE PUNCH CAN 330ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 32,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Ax7Nsp3Q5smZ5e9F3uEX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SMIRNOFF PINEAPPLE PUNCH CAN 330ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Smirnoff Red 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2500, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:PNIBLASi6AUYvoF83pvo'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Smirnoff Red 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Smirnoff Red 350 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1000, 0, 2,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:QOXC5HEi3mYt29drtfEv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Smirnoff Red 350 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Smirnoff Red 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:6xQbHgoNHyk5ZU096Q9f'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Smirnoff Red 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Smokie', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 50, 0, 29,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:UkH8DjcVdttMiS3231ta'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Smokie'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Smokie special', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Mx76k6sI2ZEhKAMUyVjF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Smokie special'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Snap B', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 17,
  0, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:UUPLIWI5lTznXP1fOwCB'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Snap B'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'SNAP CAN 330ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 24,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:3FoWRhejNxh5sDcQr7bq'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('SNAP CAN 330ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Soda Bottle', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 67,
  75, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:TVrjZWMys0lIl74g6lR9'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Soda Bottle'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Soda Pep', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 160, 0, 0,
  75, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:h13LnmZnSKOlIY6mSAqx'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Soda Pep'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Southern Comfort 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:fP56kf5gdL0kSiw7y8HM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Southern Comfort 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Southern Comfort 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:F9Dnu7eGh6wsz47WeMQV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Southern Comfort 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Special coffee', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 28,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:mZRIwNapybP51hJLH8JZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Special coffee'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Special tea', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 26,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:JL8p3AG0WAHaLlqNlerc'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Special tea'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Spinach staff', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 50, 0, 0,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2Flk99v9QsSXXD1q7ss5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Spinach staff'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Staff chips', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 8,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:fFShiooAXcM2EgvVgHOQ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Staff chips'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'take away tin', 'Other', 'LOUNGE', 'LOUNGE',
  NULL, 30, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2RpmnjsXOBvqRbf5TVZk'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('take away tin'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tanqueray Lime 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:i2IhPayHqAM8Zf5T3Ce3'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tanqueray Lime 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tanqueray No Ten 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 10000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:K9kw7eJgoZVM4Q9CDVBd'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tanqueray No Ten 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tanqueray Sevilla 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:hNOVgwJ5HC86jqiudlHx'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tanqueray Sevilla 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tanquery rangpur 1ltr', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 4500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:gC5kWkhsnltx9Uf2QekC'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tanquery rangpur 1ltr'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tanquery rangpur lime 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3800, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:RhdvW6zDYEidCEPhf1pV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tanquery rangpur lime 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'test1', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 200, 100, 3,
  3, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:JMqqCUbvgzPskyIqhUH5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('test1'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Three barrels 1ltr', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:MJJjxe1GXoVqeuVvcRxK'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Three barrels 1ltr'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tonic Water', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 150, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:XruGRJt64g3ClF3fnX0F'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tonic Water'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tuborg  green', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:2UPMYLdgV5fwESpO9ofD'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tuborg  green'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tullamore Dew 1l', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 6500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:DkNBVdxWqLiS1bTU2yYt'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tullamore Dew 1l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tumbukiza 1/2kg', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 680, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:tcYV74weQQ3ge8wbF6da'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tumbukiza 1/2kg'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tumbukiza 1kg', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 1350, 0, 30,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Pm9eSPyZmC1H0MhboNY5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tumbukiza 1kg'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Cider', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 54,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:YWhp8mH12YK2STENRpUJ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Cider'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Cider CAN 500ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 9,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:V295pvqTkEMwUG7i1KRX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Cider CAN 500ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Lager', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 83,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:UM9dSrX1yd6gM7IWbylZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Lager'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Lager CAN 500ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 13,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:s6Donk3yQ4R7sDAVS4na'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Lager CAN 500ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Lite BEER', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:3YGxM2Lf7aU4rjNpbYUl'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Lite BEER'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Lite CAN 500ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 3,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:yXv38K5CKVM08z5SxWku'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Lite CAN 500ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Malt', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 46,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:zxsW41d1jGslG3rUF3lv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Malt'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Tusker Malt CAN 500ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 28,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:ejNaDbvRq9QWAnTsrORN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Tusker Malt CAN 500ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Ugali', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 100, 0, 28,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:IDl5WxudR69rbqR5XDio'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Ugali'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Ugali staff', 'Food', 'LOUNGE', 'LOUNGE',
  NULL, 50, 0, 49,
  10, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:6hsGnpszx1ESUgjKXMTo'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Ugali staff'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Urban Water', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 0,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:UgtLm4KFP3v4rMwvfzIl'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Urban Water'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'vape woosh', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 11,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:E5CWH20YLgBicUYYHy9O'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('vape woosh'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'VAT 69 1 Litre', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 3300, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:Uvh83IkyJ7pyJli9LlyX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('VAT 69 1 Litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'VAT 69 350 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1100, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:e86AAQ2zBKALf69Xokkm'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('VAT 69 350 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'VAT 69 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2200, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:q668wLgSGaSaPZUsywl8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('VAT 69 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Viceroy 350ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1100, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:oYUGMtdvb0Oz9sqvqupX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Viceroy 350ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Viceroy 750ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 2000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:34pMDE8E9eNuKcKepwEh'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Viceroy 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'White Cap Crisp', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 3,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:5DDEBDe5jwfuC7wHGZek'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('White Cap Crisp'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'White Cap Lager', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 99,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:lnwXzNgsejq6sln7N56F'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('White Cap Lager'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'White Cap Lager CAN 500ML', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 350, 0, 5,
  24, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:uqJPUzVtBWvOPHinvmnw'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('White Cap Lager CAN 500ML'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'White cofee', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 200, 0, 40,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:h9kyBxZU7gfA6KaKiSCA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('White cofee'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'William Lawson''s 750 ml', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 1900, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:o3SyriobiA6WEpPVmVun'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('William Lawson''s 750 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Wine per Glass', 'Drinks', 'LOUNGE', 'LOUNGE',
  NULL, 300, 0, 3,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:kd5F1orq38kc4vkiSGIR'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Wine per Glass'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'woosh 1500 5.8', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 1500, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:4tvvWEYnQJv7oaY7RfFC'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('woosh 1500 5.8'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WOOSH 15000 PUFFS', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 2500, 0, 10,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:lYxXqtCbFGlww23muHQ8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WOOSH 15000 PUFFS'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WOOSH 1800 PUFFS', 'Other', 'LOUNGE', 'LOUNGE',
  NULL, 1500, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:MfZxvzmsgYpazaUCnnM8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WOOSH 1800 PUFFS'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WOOSH VAPE 9000 PUFFS ASSORTED', 'Tobacco', 'LOUNGE', 'LOUNGE',
  NULL, 2200, 0, 6,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:LOUNGE:frYx5IMSXdaVt8ozP3kh'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WOOSH VAPE 9000 PUFFS ASSORTED'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'LOUNGE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'gladiator dashboard polish 450ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 700, 0, 27,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:trFECLOiq8ZlTcCJoNhD'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('gladiator dashboard polish 450ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ac pro flamingo 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 1200, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:0QflOx9VUkzGEq58kLFS'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ac pro flamingo 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'aero airfreshener', 'Accessories', 'STORE', 'STORE',
  NULL, 500, 0, 6,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:EWX0dEEL5hmf0oC1nUEt'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('aero airfreshener'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'aero bathroom airfreshener', 'Accessories', 'STORE', 'STORE',
  NULL, 300, 0, 11,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:eYvvFFxPkZYhZZ9s8HbC'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('aero bathroom airfreshener'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'aero oud', 'Other', 'STORE', 'STORE',
  NULL, 800, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:GBpvjnsWVe4IhRzhPepF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('aero oud'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'afia 500ml', 'Other', 'STORE', 'STORE',
  NULL, 100, 0, 62,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:yPnG7NtpHWkkkepOvtbO'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('afia 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'air freshner dr marcus', 'Accessories', 'STORE', 'STORE',
  NULL, 400, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:3q3z5dG9obAMCSu9MX2R'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('air freshner dr marcus'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'airfreshner', 'Accessories', 'STORE', 'STORE',
  NULL, 400, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Qz1IBTDR9M6IyYGuMQXo'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('airfreshner'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'anti rust spray veslee 220ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 350, 0, 8,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:KjnwsgWzK3SMCVgrcdmK'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('anti rust spray veslee 220ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'back rest', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:VBThKosM3A1stDIfu7jP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('back rest'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'boot organizer', 'Accessories', 'STORE', 'STORE',
  NULL, 5000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:MEKpnKbH37MU1vaQkg2h'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('boot organizer'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'bosch wiper', 'Parts', 'STORE', 'STORE',
  NULL, 1500, 0, 8,
  4, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:T8FWBPYKUrKBog3glj9f'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('bosch wiper'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'buffing sponge standard', 'Cleaning', 'STORE', 'STORE',
  NULL, 800, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:9nGs06v4AdSu3v9wt3si'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('buffing sponge standard'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'car cover', 'Accessories', 'STORE', 'STORE',
  NULL, 8000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:e9C7nRyhBdqGHlTjsJUI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('car cover'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'car door edge protector 5m', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:H7iBxnTdQFgtBSIXF5UP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('car door edge protector 5m'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'car fm player cz 08', 'Accessories', 'STORE', 'STORE',
  NULL, 1500, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:V20ctMnoiGAwfCkwEBfP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('car fm player cz 08'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'car fm player cz 09', 'Accessories', 'STORE', 'STORE',
  NULL, 1600, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:jlZ01yIWwRU8oUzFm4wu'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('car fm player cz 09'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'car fm player cz 10', 'Accessories', 'STORE', 'STORE',
  NULL, 1700, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:gmjRDjdBaN6i5EN5aw5p'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('car fm player cz 10'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'car fm player cz 14', 'Accessories', 'STORE', 'STORE',
  NULL, 1800, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:SXSOhd5yH58cLgBrtWf6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('car fm player cz 14'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'car plan trim and bumper shine 500ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 1300, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:wLfjpL5LfnM6sqzurguT'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('car plan trim and bumper shine 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ceramic coating original', 'Cleaning', 'STORE', 'STORE',
  NULL, 17000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:IYcePramHgc9hRchREq7'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ceramic coating original'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'chamois absober 430mm by 320mm', 'Other', 'STORE', 'STORE',
  NULL, 1200, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:QYF0AjecLJm2MteVKeSr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('chamois absober 430mm by 320mm'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'chamois absorber small', 'Other', 'STORE', 'STORE',
  NULL, 1200, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:9iLAfY10TOdQJrwv2BCv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('chamois absorber small'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'colour magic silver black', 'Other', 'STORE', 'STORE',
  NULL, 3000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Ab7nHdNkFvNTavh1eTmL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('colour magic silver black'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'cosmopolitan', 'Other', 'STORE', 'STORE',
  NULL, 700, 0, 10,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:EHJU9noPwKzShq3hKwQN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('cosmopolitan'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'crystal coating sword pro 250ml', 'Accessories', 'STORE', 'STORE',
  NULL, 2500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:GqvDWflOd2Ui3gv40db7'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('crystal coating sword pro 250ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dahboard polish gladiator 295ml', 'Accessories', 'STORE', 'STORE',
  NULL, 800, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:UEO91QXSdEyrQu1uIhzb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dahboard polish gladiator 295ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dasani 500 ml', 'Drinks', 'STORE', 'STORE',
  NULL, 50, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:YaeNn47Xbp14cETIZKdN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dasani 500 ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dasani i litre', 'Other', 'STORE', 'STORE',
  NULL, 150, 0, 19,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:cwutXfuEMiOSeSJrDFLG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dasani i litre'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dashboard cover fur', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:ThhV8jXLw39jZ4Tyh4XO'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dashboard cover fur'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dashboard poilsh power eagle 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 800, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:jTilPeFffQqutUHQGR8A'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dashboard poilsh power eagle 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dashboard polish flamingo 295ml', 'Accessories', 'STORE', 'STORE',
  NULL, 800, 0, 20,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:LlMZCzPLfbEF0MD2NqIW'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dashboard polish flamingo 295ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dashboard polish flamingo spray450ml', 'Accessories', 'STORE', 'STORE',
  NULL, 700, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:uW8toaC1z69zh5FHcPgf'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dashboard polish flamingo spray450ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dashboard polish max romeo 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 1000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:NppLS5HX0OoiryWu7tZ4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dashboard polish max romeo 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'data cable sjx 47cc', 'Accessories', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:6vgFBI9leGGu921BzUUZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('data cable sjx 47cc'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'data cable sjx 48', 'Accessories', 'STORE', 'STORE',
  NULL, 1500, 0, 3,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:3Vz2KX5zBF7IJCrZ2WKh'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('data cable sjx 48'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'data cable sjx 53cc', 'Accessories', 'STORE', 'STORE',
  NULL, 1200, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:r3DpkQSg4cb2jev2CuE2'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('data cable sjx 53cc'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'data cable sjx 56cc', 'Accessories', 'STORE', 'STORE',
  NULL, 500, 0, 3,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:xNML5fzqrrdRnICVQf7b'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('data cable sjx 56cc'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'degreaser hd oto 500ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 650, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:7UrYwBk1EUcIgBXY5Hlv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('degreaser hd oto 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'door gurd', 'Other', 'STORE', 'STORE',
  NULL, 800, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Z8mgmjsSH5zoCTP9kzib'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('door gurd'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dr marcus airfreshener', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:H83HwH5dQXQ6HDoVhHRe'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dr marcus airfreshener'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dr marcus cockpit 750ml', 'Other', 'STORE', 'STORE',
  NULL, 1200, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:FYX2O6gOxrc5t9SYi2RI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dr marcus cockpit 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dr marcus decreaser', 'Other', 'STORE', 'STORE',
  NULL, 1200, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:cExaTzbiJmAmxK4DxciB'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dr marcus decreaser'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dr marcus shining spray wax', 'Other', 'STORE', 'STORE',
  NULL, 1500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:XK2ftpjlk433hxyUerlF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dr marcus shining spray wax'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'dr marcus ultimate shampoo', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:IsWP7F4SpiKwcb2zx6JN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('dr marcus ultimate shampoo'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'earphone ej 05', 'Accessories', 'STORE', 'STORE',
  NULL, 700, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:DfuC1ScTsNBxkxdhWzD6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('earphone ej 05'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'earphone ej 06', 'Accessories', 'STORE', 'STORE',
  NULL, 800, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:tRy2tpFPH2mUavxk5gFJ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('earphone ej 06'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'earphone ej 07', 'Accessories', 'STORE', 'STORE',
  NULL, 700, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:3HQ4SHE5suN7esZMrkuV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('earphone ej 07'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'eco fp pro fix point', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:D3csxp7aSDXOC9HxvoJZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('eco fp pro fix point'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'engine cleaner shield 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:g1aMXAVmhK81DvTIgSGs'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('engine cleaner shield 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'farecla g3', 'Cleaning', 'STORE', 'STORE',
  NULL, 10000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:1wHYoN43YzMn2GqP8DWM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('farecla g3'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'farecla g3 wax', 'Accessories', 'STORE', 'STORE',
  NULL, 4500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Rzn1E4PySc9t8via0LVu'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('farecla g3 wax'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'fast charger ycd 03', 'Accessories', 'STORE', 'STORE',
  NULL, 1800, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Z9Es8i0BVL5iUzFlvt56'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('fast charger ycd 03'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'fast charger ycd 10t', 'Accessories', 'STORE', 'STORE',
  NULL, 1300, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:2KfznbWa9Ah7dXjw95LR'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('fast charger ycd 10t'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'fire stop', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:xMti2kNxan7lpa6oMVHw'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('fire stop'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'fire stop abri 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 1000, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:4IztF9umQeCfAe3ILjVZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('fire stop abri 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'first aid kit', 'Accessories', 'STORE', 'STORE',
  NULL, 650, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:pIrnWcHb6v7Thtkl9iS2'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('first aid kit'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'fix point wipers', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:a4AV7c3S7wQvTG9OcSLl'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('fix point wipers'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'fixpoint wippers', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 3,
  4, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:R6lwKlDJy4flnTukO5Hb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('fixpoint wippers'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flag airfreshener', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:LdAGfs7elzKq28puDZMO'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flag airfreshener'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo car wash shampoo', 'Other', 'STORE', 'STORE',
  NULL, 700, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:pobmDpZpqMTYyiFjGkfy'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo car wash shampoo'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo ceramic coating wax', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:rL1EAdOw5JRLdkGXCMWp'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo ceramic coating wax'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo colour miracle', 'Other', 'STORE', 'STORE',
  NULL, 1500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:PA35PrD41ETW0juvE8NG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo colour miracle'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo coolant 1l', 'Other', 'STORE', 'STORE',
  NULL, 700, 0, 7,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:C2PAkMVSKVRRuERNDj1W'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo coolant 1l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo dashboard polish', 'Accessories', 'STORE', 'STORE',
  NULL, 800, 0, 21,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Ihue6rTePLjlb9vY7wfc'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo dashboard polish'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo headlight restorer', 'Other', 'STORE', 'STORE',
  NULL, 1500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:XDgQSZEUbxYuREp1oApP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo headlight restorer'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo leather polish 500ml', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 19,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:zth29TGoALz1BqEo19zM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo leather polish 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo micro fiber towel', 'Other', 'STORE', 'STORE',
  NULL, 500, 0, 20,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:EJlpa75CmBUhHKgHLL22'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo micro fiber towel'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo plastic restorer 300ml', 'Other', 'STORE', 'STORE',
  NULL, 1500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:HxjPysV620f9erCruGjC'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo plastic restorer 300ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo polish car wax', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 8,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:CbxVLBHBpmA7OtoO6j9F'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo polish car wax'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo protect and shine 1.2l', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:pBE728f6213P3claDcdt'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo protect and shine 1.2l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo tire form', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:outsjo1g2MYKahH3hSwS'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo tire form'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo tire gel 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 1200, 0, 16,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:jvzscfdohmwA1rXZTuAN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo tire gel 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo tire shine 500ml', 'Tyres', 'STORE', 'STORE',
  NULL, 800, 0, 10,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:3xoWt2DTPZk6SdHxypua'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo tire shine 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo tire shine 5l', 'Other', 'STORE', 'STORE',
  NULL, 6000, 0, 1,
  2, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:sVB0gCTkY5yjtOg8mnbz'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo tire shine 5l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo wash and wax 2l', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:mvMGoPU4brUXEs4Qu6Lv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo wash and wax 2l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo wash and wax 5l', 'Other', 'STORE', 'STORE',
  NULL, 4500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:WustjsMNdQV5j4AbvBFX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo wash and wax 5l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'flamingo wheel cleaner', 'Other', 'STORE', 'STORE',
  NULL, 1200, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:gfdF5Is1zsyfMpr3b6a4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('flamingo wheel cleaner'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'floor mat', 'Accessories', 'STORE', 'STORE',
  NULL, 5000, 0, 2,
  2, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:CdO2qCLzgxK6GJoNWswZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('floor mat'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'formula 1 colour magic 500ml', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:UyH7RbVr3M49vvLRratB'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('formula 1 colour magic 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'formula 1 fast wax 473ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:5yYfgN6jwyMY2GsSDSTP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('formula 1 fast wax 473ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'formula 1 mr leather 237ml', 'Other', 'STORE', 'STORE',
  NULL, 1200, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:tghNNfXJCYgcFMqLiL1U'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('formula 1 mr leather 237ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'formula 1 polishing', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:eMoGZ7ugPafPqqgsGoyX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('formula 1 polishing'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'getsun tire gel', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:rd6NH0KfdYdREActceaX'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('getsun tire gel'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'gladiator  shine and protect', 'Other', 'STORE', 'STORE',
  NULL, 800, 0, 20,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:DdQwiDvx0V5TVKN2GW1P'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('gladiator  shine and protect'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'handboss universal foam cleaner', 'Other', 'STORE', 'STORE',
  NULL, 500, 0, 21,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:sBZO8mOw8vORdl8iOYrS'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('handboss universal foam cleaner'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'hard shell finish liquid wax turtle wax 473ml', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:uE3X7FUCYGrfJzp71fz9'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('hard shell finish liquid wax turtle wax 473ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'headlight restorer gladiator 300ml', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:xA71PcpBlb7tl107UpWy'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('headlight restorer gladiator 300ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'headlight restorer turtle wax 300ml', 'Accessories', 'STORE', 'STORE',
  NULL, 1500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:u8od5hCLArtPcSLzxAeW'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('headlight restorer turtle wax 300ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'heineken zero', 'Drinks', 'STORE', 'STORE',
  NULL, 350, 0, 20,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:3wiTjQcG66nco5oyal9R'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('heineken zero'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ikeda airfreshener', 'Other', 'STORE', 'STORE',
  NULL, 1200, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:mUydcYZ46QJs1Eyu6ebG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ikeda airfreshener'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'insurence pocket', 'Other', 'STORE', 'STORE',
  NULL, 500, 0, 10,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:FWhcCtyKMYiihqKwgAJi'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('insurence pocket'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'jd fire 750ml', 'Drinks', 'STORE', 'STORE',
  NULL, 4000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:fpRPesCuiyI7gM2A7LdZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('jd fire 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'jet black turtle wax 355ml', 'Accessories', 'STORE', 'STORE',
  NULL, 4500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:i2OX1AShC4OixyS325Hb'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('jet black turtle wax 355ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'key chain box', 'Other', 'STORE', 'STORE',
  NULL, 5000, 0, 5,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:x5hRQ6LNU1F4us51rrvh'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('key chain box'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'keychain', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 15,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:rpxiQBh5Qzk9r48Nztuk'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('keychain'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'license plate frame', 'Other', 'STORE', 'STORE',
  NULL, 2500, 0, 13,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:EcXPchAhzXtAex4Mb9gf'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('license plate frame'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'lock nut washer', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:U2Yof9UVNtNVJjcsPLNw'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('lock nut washer'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'lock nuts normal', 'Other', 'STORE', 'STORE',
  NULL, 500, 0, 15,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:EWO52i1SpxTMEEm8yWUo'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('lock nuts normal'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'long island', 'Other', 'STORE', 'STORE',
  NULL, 800, 0, 15,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Ou8cCX44AAQC0N0cUk7g'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('long island'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'maxromeo', 'Accessories', 'STORE', 'STORE',
  NULL, 1000, 0, 6,
  3, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:npUJuGOFATGxTqGKeI4W'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('maxromeo'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'mazda key holder', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:xoORYEkG773bxIaIJkm4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('mazda key holder'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'minute maid 400ml', 'Drinks', 'STORE', 'STORE',
  NULL, 100, 0, 10,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:aFNMffWaIMpHxp3gEkI4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('minute maid 400ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'mix go', 'Drinks', 'STORE', 'STORE',
  NULL, 250, 0, 90,
  12, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:0ymFtGNih9OOft6dopzY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('mix go'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'moje auto big', 'Other', 'STORE', 'STORE',
  NULL, 1500, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:CKCCdQMoTZkvB8Wojpjd'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('moje auto big'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'moje auto small', 'Other', 'STORE', 'STORE',
  NULL, 1100, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:iJlMygJfavVPMYGdDMww'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('moje auto small'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'monkey shoulder 750ml', 'Drinks', 'STORE', 'STORE',
  NULL, 5000, 0, 2,
  2, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:VLytV8yUgeOnfUFtX8hf'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('monkey shoulder 750ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'neckband headphone', 'Accessories', 'STORE', 'STORE',
  NULL, 2500, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Q2nbokQNCxjaSBHLjGh1'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('neckband headphone'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'oto decreaser 500ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 650, 0, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:7WIaMNOZIXbDoNOb3RMx'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('oto decreaser 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'oto decreaser 5l', 'Other', 'STORE', 'STORE',
  NULL, 4000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:TOjDAFZonbAEwBrJtmXE'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('oto decreaser 5l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Oto Degreaser', 'Cleaning', 'STORE', 'STORE',
  NULL, 650, 500, 3,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:gDjHQ1LZYHIvPHjOIrAj'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Oto Degreaser'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'power eagle dashboard shine 500ml', 'Other', 'STORE', 'STORE',
  NULL, 800, 0, 20,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:oz75mTn7eVJ3WSMr4EGE'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('power eagle dashboard shine 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'power eagle electronic cleaner 250ml', 'Other', 'STORE', 'STORE',
  NULL, 700, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:iQsP092zPkCMVSOgQubG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('power eagle electronic cleaner 250ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'power eagle tireshine 500ml', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:YAG4NWUaOnuvsQ1r2guo'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('power eagle tireshine 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'powerbank 22.5w', 'Accessories', 'STORE', 'STORE',
  NULL, 5000, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:SZ39SlAgxntUb3fsFgkn'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('powerbank 22.5w'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'powerbank superfast', 'Accessories', 'STORE', 'STORE',
  NULL, 3500, 0, 0,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:0fRgLPfvnso29dwnA4H9'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('powerbank superfast'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'protetact flamingo 1.2l', 'Accessories', 'STORE', 'STORE',
  NULL, 3000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:gN7yqJuaRMsOZ8WyKyYM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('protetact flamingo 1.2l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'redbull can red', 'Other', 'STORE', 'STORE',
  NULL, 300, 0, 24,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:nwkre5UTtRiVXKqtzLKp'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('redbull can red'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'redbull red', 'Drinks', 'STORE', 'STORE',
  NULL, 300, 0, 10,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:mNh1CZfnTCuBDFJ3KKCN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('redbull red'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'road star', 'Accessories', 'STORE', 'STORE',
  NULL, 10000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:rOqNiDtVfLbyD8RmDdny'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('road star'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'rubbing compound flamingo', 'Accessories', 'STORE', 'STORE',
  NULL, 3500, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:1gDUmZZ2jZv2z8kqJAbY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('rubbing compound flamingo'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'rubbing compound veslee 230g', 'Accessories', 'STORE', 'STORE',
  NULL, 1000, 0, 0,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:cPVmqTyFzukenOka8uMB'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('rubbing compound veslee 230g'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  's0da bottle 300ml', 'Drinks', 'STORE', 'STORE',
  NULL, 50, 0, 41,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:UC7Kzcvz1ZWfWfBSlt4G'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('s0da bottle 300ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'sameili airfreshener', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:9JVFYuG0hr7tAndGGbFM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('sameili airfreshener'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'scratch remover gladiator', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:u5fUTLJlCSDDPQpoLFOt'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('scratch remover gladiator'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'selfie stick', 'Accessories', 'STORE', 'STORE',
  NULL, 1500, 0, 3,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:MRncnQT7KP36XoEvwmvt'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('selfie stick'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'shield sheen 300ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 1000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:7NACTuqgVSR4K1O6od1r'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('shield sheen 300ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'shoulder pad omp', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:TNav3E9ED7m95qSdhJA3'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('shoulder pad omp'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'soda  plastic 350ml', 'Other', 'STORE', 'STORE',
  NULL, 50, 0, 14,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:CYP4FO1IWT8MHicwK4oG'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('soda  plastic 350ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'soda plastic 500ml', 'Drinks', 'STORE', 'STORE',
  NULL, 80, 0, 26,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:H9F6R6yMCExSOV1mi65B'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('soda plastic 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'sponge', 'Other', 'STORE', 'STORE',
  NULL, 150, 0, 11,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:SF7mCTya5wEglgFtrzEY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('sponge'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'spray paint', 'Other', 'STORE', 'STORE',
  NULL, 500, 0, 10,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:8aFDA66Rxz4fuVUKLzl4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('spray paint'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'spray paint hi stick 450ml', 'Accessories', 'STORE', 'STORE',
  NULL, 750, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:YSImzixtJC5k5iclg3h8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('spray paint hi stick 450ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'steering cover', 'Other', 'STORE', 'STORE',
  NULL, 3000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:cUR8kDZz2rqusfoqYU7m'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('steering cover'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'tailight', 'Accessories', 'STORE', 'STORE',
  NULL, 1500, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:UAdJVkUEL9BZ9COvAqXP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('tailight'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'tissue holder', 'Accessories', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:HSl4fIVtDWV1LCGMAy4v'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('tissue holder'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'true wireless earphones', 'Accessories', 'STORE', 'STORE',
  NULL, 3200, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:z8EwaHHTxQyXU2GxQhHi'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('true wireless earphones'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'turtlewax dashboad spray', 'Accessories', 'STORE', 'STORE',
  NULL, 1200, 0, 6,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:G0XZOKFWnS2vyvHFgvCQ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('turtlewax dashboad spray'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'turtlewax jet black 500ml', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:g9U2QlRiWQ72Oq46G7DO'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('turtlewax jet black 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'turtlewax polish', 'Other', 'STORE', 'STORE',
  NULL, 2000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:I4bUVTcemv74kpBc98ZH'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('turtlewax polish'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'type c data cable', 'Accessories', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:DTe8nTYph6zUh7DJbXxT'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('type c data cable'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'urban 26', 'Other', 'STORE', 'STORE',
  NULL, 800, 0, 4,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:8YsfNBq1HTgQ6X9iv58b'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('urban 26'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'usb to type c data cable', 'Accessories', 'STORE', 'STORE',
  NULL, 1200, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:V3V154twWHotV26YzHCW'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('usb to type c data cable'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'veslee electronic cleaner 450ml', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:u274kT2l2vyDDwdiGy4b'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('veslee electronic cleaner 450ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'veslee tire gel', 'Other', 'STORE', 'STORE',
  NULL, 1000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:WOscGkgWhwFduGI921U7'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('veslee tire gel'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'water mark remover 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 3000, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:WQ29c5gmMzRqnLKWvWE9'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('water mark remover 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'watermark remover', 'Other', 'STORE', 'STORE',
  NULL, 800, 0, 6,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Zl2tkbYE9BCLnnE2soLQ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('watermark remover'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'wheel and tire spray cleaner pro 500ml', 'Cleaning', 'STORE', 'STORE',
  NULL, 1000, 0, 1,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:7Ktr8EohedWGKJ7SVM7Q'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('wheel and tire spray cleaner pro 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'windshield washer flamingo 500ml', 'Accessories', 'STORE', 'STORE',
  NULL, 800, 0, 2,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:GE5ILgdvbUUwoW1kpSsI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('windshield washer flamingo 500ml'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'winso airfreshener', 'Accessories', 'STORE', 'STORE',
  NULL, 600, 0, 15,
  5, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:GTgiXbIE6KRsO0FKudPZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('winso airfreshener'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'wireless headset ts 5', 'Accessories', 'STORE', 'STORE',
  NULL, 3200, 0, 2,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:Xzk8FslKTFSHPGU97PXv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('wireless headset ts 5'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'wireless keyboard and mouse set', 'Accessories', 'STORE', 'STORE',
  NULL, 4500, 0, 1,
  1, true, false, NULL, 0,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:STORE:iebG0inQsyN3PQv7bIDS'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('wireless keyboard and mouse set'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'STORE'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'black part restoration', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:uGusrPROggp6rkBoO24m'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('black part restoration'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'BUFFING', 'Special', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:A1GXqrWnFS2PkoPHFlzx'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('BUFFING'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Buffing - saloon', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 2500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:yAK0qqbp055HwZKgBbeK'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Buffing - saloon'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'BUFFING (Scratch removal)', 'Special', 'CARWASH', 'CARWASH',
  NULL, 300, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:nqgBgDzgkYxPCE3eK0Ai'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('BUFFING (Scratch removal)'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'BUFFING MINI SUV', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 3500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:RIqX3dLhwzzzg14gt20D'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('BUFFING MINI SUV'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'BUFFING SALON', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 2500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:HnrWourbV7NzMDGCAKlc'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('BUFFING SALON'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'BUFFING SUV', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 4000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:kp7PoLdJVOmiddVIw1qI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('BUFFING SUV'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET', 'Carpets and Rugs', 'CARWASH', 'CARWASH',
  NULL, 800, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:DFDkiQN99YGY0m1HzmVA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 2*6', 'Carpets and Rugs', 'CARWASH', 'CARWASH',
  NULL, 400, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:ASm4yGYZ74T6rCgINfzc'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 2*6'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 3*5', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 500, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:nah9RvUIQMurczzEzKPr'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 3*5'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 4*6', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 600, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:LA3Ppyex1D4OYNtNqJjj'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 4*6'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 5*8', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 700, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:8soVfUTaSXBQwsvMlqLp'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 5*8'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 6*9', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:vTDlkniJoyEElxoZkHZu'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 6*9'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 7*10', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:ClG3aivIIntV01HBQOBa'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 7*10'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 8*10', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 1200, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:hXMqJegIpxVOSzi6182Q'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 8*10'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CARPET 9*12', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 1300, 0, 0,
  0, false, false, 'carpet', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:1oiWN21VUstuqTAlZ2zg'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CARPET 9*12'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ceramic coating mini', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 4500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:UXWLPaCAROr4dWkgD6hd'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ceramic coating mini'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'CLASSIC PACKAGE SALON', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 23000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:UfXVrTZMbD52WNpqQiZF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('CLASSIC PACKAGE SALON'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'classic tint full', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 14500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:PInNDcyj5Mkt15CtcpsC'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('classic tint full'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'classic tint half', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 9000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:VDdMac9e4ZlMWuf6JagO'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('classic tint half'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'crystall coating', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:A8dTclXbsS8O34pNcM9I'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('crystall coating'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'DASHBOARD POLISH', 'Maintenance', 'CARWASH', 'CARWASH',
  NULL, 300, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:n6rHMRvzXrx4SSfYqW3R'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('DASHBOARD POLISH'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Engine Wash Deagreaser', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 600, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:JbdV8R2lI9ctNhYVeYAN'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Engine Wash Deagreaser'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Engine Wash Detailing', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 2000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:GRru0tTPtuPyB84XyYL5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Engine Wash Detailing'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Engine Wash Normal', 'Maintenance', 'CARWASH', 'CARWASH',
  NULL, 300, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:qJjJ7I1ndGvOemnnqOE6'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Engine Wash Normal'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Engine Wash Steam', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:dLwDGxCKlenB8PI5FmGa'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Engine Wash Steam'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'exterior detail body', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:DWibmDco7ZS298GgFO50'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('exterior detail body'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'EXTERIOR WASH', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 200, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:KftwS12gV9KVhEOe5Bzz'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('EXTERIOR WASH'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'HEADLIGHT RESTORATION 1/2', 'Maintenance', 'CARWASH', 'CARWASH',
  NULL, 500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:J3176CFsdXJu8mRE3IF5'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('HEADLIGHT RESTORATION 1/2'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'HEADLIGHT RESTORATION FULL', 'Maintenance', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:IOZP7JCmAl4hZH8CoYq4'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('HEADLIGHT RESTORATION FULL'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'INTERIOR DETAILING MINI SUV', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 5000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:HyB61gpFicIwLrieUiQJ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('INTERIOR DETAILING MINI SUV'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'INTERIOR DETAILING MINI SUV BASIC', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 3500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:1VNnOLkcMSJDtc8r0gJy'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('INTERIOR DETAILING MINI SUV BASIC'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'INTERIOR DETAILING SALON', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 3000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:C1XKnrqnjJ9iQFdE3TkI'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('INTERIOR DETAILING SALON'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'INTERIOR DETAILING SUV', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 5000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:vzy2zvUqOoOmGbU4tDXY'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('INTERIOR DETAILING SUV'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'INTERIOR DETAILING SUV BASIC', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 3500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:vLeQq4xidnQwhjDjHVkJ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('INTERIOR DETAILING SUV BASIC'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'LEATHER POLISH', 'Maintenance', 'CARWASH', 'CARWASH',
  NULL, 400, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:vF3jtvgHeMUkszR9ykkD'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('LEATHER POLISH'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'MOTORBIKE', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 100, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:t0gWmoNV7tqhOyrfW8Vm'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('MOTORBIKE'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Normal Wash Mini SUV', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 400, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:uxrsH3735ajS6a83cta8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Normal Wash Mini SUV'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Normal Wash Salon', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 300, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:DSiu0gUuy70fVclHLA4Z'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Normal Wash Salon'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ROOF CLEANING SUV', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:SQ4aZ79Da6jPUw4a1JJz'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ROOF CLEANING SUV'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'ROOF DETAILING SALON', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:jIFZxCi8G9ex8ugQAID8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('ROOF DETAILING SALON'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'rust removal', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 700, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:bM2fXkbnlCXu982QOOST'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('rust removal'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'soap penalty 4200 5l', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 4200, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:5LpvKrwmJ1QtYPpSObzF'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('soap penalty 4200 5l'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'steam wash', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1300, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:EEVYXbZvgPNVtpiBuZzL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('steam wash'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'TIRE SHINE', 'Maintenance', 'CARWASH', 'CARWASH',
  NULL, 400, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:MPv4eltHSTGVwuDHcQTc'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('TIRE SHINE'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'UNDER WASH', 'Wash', 'CARWASH', 'CARWASH',
  NULL, 400, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:xaa5brzgfNHdxgwb3wyZ'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('UNDER WASH'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'URBAN CLASSIC DETAILING', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 8999, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:1gNXpeOQVjFRKvUJ4GvA'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('URBAN CLASSIC DETAILING'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'URBAN CLASSIC PACKAGE', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:TUxGYmrbzJdFkJ5N9LqM'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('URBAN CLASSIC PACKAGE'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'Vacuum cleaning', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 300, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:tvUYAm4Tq0aik0JMT8cv'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('Vacuum cleaning'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WATERMARK BASIC', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:VJQneTwsdHthBCuPD0L8'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WATERMARK BASIC'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WATERMARK FULL', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 2000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:Iv89JWKZc7P2s2QfUnYV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WATERMARK FULL'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WATERMARK REMOVAL HALF', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 1500, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:FnlqB65jLuexuUyHthsw'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WATERMARK REMOVAL HALF'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WAXING', 'Maintenance', 'CARWASH', 'CARWASH',
  NULL, 300, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:1avn91cWvTepOSOF2HvP'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WAXING'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

INSERT INTO public.inventory (
  name, category, unit, department, barcode, price, cost_price, stock_level, min_stock,
  track_stock, archived, service_type, commission, source_ref
)
SELECT
  'WHEEL CLEANING', 'Detailing', 'CARWASH', 'CARWASH',
  NULL, 2000, 0, 0,
  0, false, false, 'vehicle', 30,
  'RECOVERY_BATCH_20261219:INVENTORY-PDF:CARWASH:UvMCrdLVTzgi4cUAmHXL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory existing
  WHERE (
    (NULL IS NOT NULL AND existing.barcode = NULL)
    OR (
      lower(regexp_replace(btrim(existing.name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim('WHEEL CLEANING'), '\s+', ' ', 'g'))
      AND upper(coalesce(existing.unit, '')) = 'CARWASH'
    )
  )
);

COMMIT;
