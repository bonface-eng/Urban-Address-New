# Inventory Recovery — Conflicts, Data Quality & Image Import Proposal

> **Batch marker:** `RECOVERY_BATCH_20261219`  
> **Status:** SQL generated for review only — **NOT executed against live Supabase.**  
> **Source dataset:** `reference-repo/supabase/migrations/20261206000016_complete_inventory_source_import.sql`

## 1. Old Seed Summary & Reconciliation
| Metric | Count |
| --- | ---: |
| Total rows in old seed (`20261206000016`) | 525 |
| Deduplicated unique candidates in recovery SQL | 495 |
| Duplicate `norm(name) + unit` rows held back as conflicts | 30 |
| Non-carwash items with missing/zero `cost_price` | 447 |
| Items with corrupted scientific-notation barcodes (nulled in recovery SQL) | 174 |
| Items with negative seed stock (clamped to `0` in recovery SQL) | 14 |
| Items with blank category in seed (defaulted to `Other` / `Wash`) | 67 |

> **Note:** Exact live counts (*already present vs to insert*) will be confirmed when you run the read-only diagnostic SQL in Supabase SQL Editor. Because `20261219000003_inventory_recovery.sql` uses `WHERE NOT EXISTS`, it inserts **only** items missing from your live `public.inventory` table.

## 2. Duplicate / Conflicting Items Inside Old Seed (Owner Decision Required)
- **richot 750ml** (`LOUNGE`): price `KES 2000` vs `KES 1800` · category `Drinks` vs `Drinks`
- **SAUSAGE** (`LOUNGE`): price `KES 50` vs `KES 50` · category `Food` vs `Food`
- **cosmopolitan** (`STORE`): price `KES 700` vs `KES 700` · category `(blank)` vs `(blank)`
- **floor mat** (`STORE`): price `KES 5000` vs `KES 4000` · category `Accessories` vs `(blank)`
- **monkey shoulder 750ml** (`STORE`): price `KES 5000` vs `KES 5000` · category `Drinks` vs `Drinks`
- **MONKEY SHOULDER 750ML** (`STORE`): price `KES 5000` vs `KES 5000` · category `Drinks` vs `Drinks`
- **redbull red** (`STORE`): price `KES 300` vs `KES 350` · category `Drinks` vs `Drinks`
- **sponge** (`STORE`): price `KES 150` vs `KES 150` · category `(blank)` vs `Oils`
- **BLACK PART RESTORATION** (`CARWASH`): price `KES 1000` vs `KES 2000` · category `Detailing` vs `Detailing`
- **BUFFING** (`CARWASH`): price `KES 1000` vs `KES 800` · category `Special` vs `Special`
- **BUFFING** (`CARWASH`): price `KES 1000` vs `KES 400` · category `Special` vs `Special`
- **BUFFING** (`CARWASH`): price `KES 1000` vs `KES 500` · category `Special` vs `Special`
- **BUFFING** (`CARWASH`): price `KES 1000` vs `KES 1500` · category `Special` vs `Special`
- **BUFFING SALON** (`CARWASH`): price `KES 2500` vs `KES 3000` · category `Detailing` vs `Detailing`
- **BUFFING SUV** (`CARWASH`): price `KES 4000` vs `KES 4500` · category `Detailing` vs `Detailing`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 700` · category `Carpets and Rugs` vs `Carpets and Rugs`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 600` · category `Carpets and Rugs` vs `Carpets and Rugs`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 1200` · category `Carpets and Rugs` vs `Carpets and Rugs`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 1100` · category `Carpets and Rugs` vs `Carpets and Rugs`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 900` · category `Carpets and Rugs` vs `Carpets and Rugs`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 1500` · category `Carpets and Rugs` vs `Carpets and Rugs`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 500` · category `Carpets and Rugs` vs `Special`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 400` · category `Carpets and Rugs` vs `Special`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 1000` · category `Carpets and Rugs` vs `Special`
- **CARPET** (`CARWASH`): price `KES 800` vs `KES 1400` · category `Carpets and Rugs` vs `Carpets and Rugs`
- **exterior detail body** (`CARWASH`): price `KES 500` vs `KES 1500` · category `Detailing` vs `Detailing`
- **exterior detail body** (`CARWASH`): price `KES 500` vs `KES 2000` · category `Detailing` vs `Detailing`
- **steam wash** (`CARWASH`): price `KES 1300` vs `KES 1500` · category `Detailing` vs `Detailing`
- **steam wash** (`CARWASH`): price `KES 1300` vs `KES 1200` · category `Detailing` vs `Detailing`
- **STEAM WASH** (`CARWASH`): price `KES 1300` vs `KES 2000` · category `Detailing` vs `Detailing`

## 3. Negative Seed Stock Items (Clamped to `0` in Recovery SQL)
- **Black Label TOT** (`LOUNGE`): seed stock `-2` → clamped to `0`
- **camino clear tot** (`LOUNGE`): seed stock `-3` → clamped to `0`
- **Gilbeys TOT** (`LOUNGE`): seed stock `-5` → clamped to `0`
- **Grant's 350 ml** (`LOUNGE`): seed stock `-1` → clamped to `0`
- **Guinness** (`LOUNGE`): seed stock `-3` → clamped to `0`
- **John Bar Black 750 ml** (`LOUNGE`): seed stock `-1` → clamped to `0`
- **Jose Quavo GOLD TOT** (`LOUNGE`): seed stock `-17` → clamped to `0`
- **jose Silver Tot** (`LOUNGE`): seed stock `-7` → clamped to `0`
- **mucho mas 750ml** (`LOUNGE`): seed stock `-1` → clamped to `0`
- **SMIRNOFF GUARANA 330ML** (`LOUNGE`): seed stock `-1` → clamped to `0`
- **Spinach staff** (`LOUNGE`): seed stock `-1` → clamped to `0`
- **Tusker Lite BEER** (`LOUNGE`): seed stock `-7` → clamped to `0`
- **Viceroy 350ML** (`LOUNGE`): seed stock `-1` → clamped to `0`
- **Viceroy 750ml** (`LOUNGE`): seed stock `-1` → clamped to `0`

## 4. Motorbike Service Default (Confirm With Owner)
- **Service:** `MOTORBIKE` · Category: `Wash` · Price: `KES 100` (exact match from old seed).
- **Commission rate:** Default `30%` (`KES 30` on `KES 100`) applied — **no separate motorbike rule existed in the old project. Please confirm with owner.**

## 5. Separate Final Step — Old Product Images Migration Proposal (152 Files)
Files found in `reference-repo`:
- `Store Images/`: **60** image files
- `Lounge Images/`: **92** image files

**Recommended method (One-Supabase Rule, no service-role key required):**
1. Apply migration `20261219000001_inventory_stock_reason_and_storage.sql` so the `public-assets` bucket exists with admin-only upload policies (JPG/PNG/WebP, max 2 MB).
2. Use the existing admin **Inventory → Edit Product → Upload Image** UI (or a temporary one-off admin-only import page you approve) running strictly through your signed-in admin session under RLS.
3. No images have been uploaded yet; products without images render a clean placeholder icon.

## 6. SQL Execution Order (Run Yourself After Taking a Backup)
1. **(a) Backup:** Take a full Supabase snapshot/backup.
2. **(b) Migrations:**
   - `supabase/migrations/20261219000001_inventory_stock_reason_and_storage.sql` (rollback: `_down.sql`)
   - `supabase/migrations/20261219000002_staff_pay_fields_and_audit.sql` (rollback: `_down.sql`)
3. **(c) Recovery SQL:**
   - `supabase/recovery/20261219000003_inventory_recovery.sql` (rollback: `20261219000003_inventory_recovery_rollback.sql`)
4. **(d) Image import:** Separate step after reviewing mappings.
