# Restoration Audit Report

## Reference vs Destination Comparison

### Architecture
- **Reference**: Next.js 15 App Router, Supabase PostgreSQL (via js), Firebase/Firestore patterns for some data, custom hook `useDb` supporting both Supabase client and Firestore-style collections
- **Destination**: Next.js 15.5.9 App Router, Supabase native with `supabase.from('table').select()` patterns, `useDb()` hook that supports both clients

### Key Files Compared

| Feature | Reference Implementation | Destination Status |
|---------|----------------------|-------------------|
| Dashboard | Full `src/app/dashboard/page.tsx` with AreaChart, BarChart, KPI cards, department breakdown, insights, shift reports | Present but simplified - missing some insights, chart configurations, and design polish |
| Lounge POS | Full `src/app/lounge/page.tsx` with product catalogue, cart, payment (CASH/MPESA), kitchen sending, held bills, reprints, X/Z reports | Present but UI differs - different component styling, layout, and some feature variations |
| Store POS | Full `src/app/store/page.tsx` with product catalogue, cart, payment, held bills, X/Z reports | Present but UI differs |
| Carwash POS | Full `src/app/carwash/page.tsx` with vehicle details, service selection, attendant assignment, job creation | Present but UI differs - different vehicle selection flow |
| Navigation | `src/navigation-config.ts` or similar with 30+ entries | Partial - fewer entries, some role-based restrictions missing |
| Receipt Generation | `lib/receipt-builder.ts` with 58mm/80mm thermal printing, printer dispatch | Present but may have different CSS/format |
| X/Z Reports | `components/pos/shift-report-dialog.tsx` + `lib/shift-report-utils.ts` | Present but may have different report content/generation |
| Inventory | `supabase/migrations/20261128000013_import_lounge_inventory.sql` with 290 rows | Present but data may differ |
| Authentication | `src/lib/supabase/client.ts`, `src/lib/supabase/admin.ts`, `src/hooks/use-profile.ts` | Present |
| Permissions | `src/lib/permissions.ts`, `src/components/permissions/` | Present but may have different role definitions |
| Assets | `Lounge Images/`, `Store Images/` folders with product photos | Present but may have different images/naming |

### Missing / Incomplete Functionality

1. **Landing Page**: Reference has complete landing at `https://urban-address-4c1s.vercel.app/` with hero, branding, departments, footer; destination has `src/app/(marketing)/page.tsx` and `src/app/layout.tsx` but may differ in design

2. **Dashboard Design**: Reference has specific color scheme (`bg-[#FFF9F2]`, `border-[#FFEDD5]`, orange accent `#FF6A00`), specific chart colors, KPI card designs; destination has similar but not identical styling

3. **POS Product Cards**: Reference `POSProductCard` component; destination has similar but different implementation

4. **Receipt CSS/Formatting**: Reference receipt design may differ from destination's `ReceiptPreview` component

5. **Navigation Role Filtering**: Reference has specific `isAuthorized` checks and role-based sidebar; destination has `livePerms` and `useLivePermissions` but may have different permission logic

6. **Carwash Vehicle Details**: Reference has specific vehicle make/model/color selection flow; destination has similar but different implementation with `makesFor()`, `modelsFor()` helpers

7. **Shift Report Generation**: Reference `generateShiftReportTxt()` produces specific TXT format; destination may have different implementation

8. **X/Z Report Content**: Reference produces specific reports with opening cash, department breakdowns, payment method totals; destination's reports may have different fields

9. **Inventory Department Resolution**: Reference uses `resolvePosProductDepartment()` client-side; destination has similar but may have different department assignment logic

10. **Image Mapping**: Reference has specific product-to-image mappings; destination may have different image references

### Restoration Priority

**High Priority** (visual design and core workflows):
- Landing page restoration
- Dashboard visual restoration (colors, charts, KPI cards)
- Lounge POS UI restoration
- Store POS UI restoration
- Carwash POS UI restoration

**Medium Priority** (functionality alignment):
- POS product matching and department assignment
- Receipt formatting and printing
- X/Z report content and generation
- Navigation role-based access
- Asset/image restoration

**Lower Priority** (enhancements):
- Additional report features
- Extra filtering options
- Non-essential UI polish

### Risks and Dependencies

1. **Database Schema**: Reference uses Firestore-style collection queries (`collection(firestore, 'orders')`) while destination uses Supabase `supabase.from('orders').select()`. Need to ensure queries are compatible.

2. **Image Paths**: Reference may have different image URLs/paths than destination. Need to verify each product's image reference.

3. **Supabase RLS Policies**: Reference may have different RLS policies that affect which rows are visible.

4. **Component Dependencies**: Reference uses `lucide-react` icons, `recharts` for charts, `ui/*` component library - destination has same dependencies but may have different versions or implementations.

5. **Tailwind Config**: Reference may have custom Tailwind utilities (`cn`, `shadow-mobile`, `border-zinc-100`) that need to be consistent.

### Verification Methods

1. **Visual comparison**: Open reference website, compare with destination at desktop/mobile breakpoints
2. **Functional tests**: Complete POS workflow (add product → checkout → receipt → print)
3. **Report validation**: Generate X/Z report, verify contents match underlying data
4. **Image validation**: Ensure all product images load without broken paths
5. **Authentication test**: Login/logout flow, role-based navigation