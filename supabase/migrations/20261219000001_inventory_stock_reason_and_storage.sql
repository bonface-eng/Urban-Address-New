-- =============================================================================
-- PROPOSED MIGRATION (DO NOT RUN AUTOMATICALLY — REVIEW & RUN AFTER BACKUP)
-- File: 20261219000001_inventory_stock_reason_and_storage.sql
-- Purpose:
--   1. Add optional delta/reason columns to public.inventory_stock_change
--      for audited stock reductions and restocks.
--   2. Ensure Supabase Storage bucket `public-assets` exists with a strict
--      2 MB limit and JPG/PNG/WebP MIME restriction, plus public read and
--      admin-only write/update/delete policies.
-- Safety:
--   - Additive only. No existing rows are modified or deleted.
-- =============================================================================

BEGIN;

ALTER TABLE IF EXISTS public.inventory_stock_change
  ADD COLUMN IF NOT EXISTS delta numeric,
  ADD COLUMN IF NOT EXISTS reason text;

-- Ensure `public-assets` bucket exists (2 MB limit, JPG/PNG/WebP only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'public-assets',
  'public-assets',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "public_assets_read" ON storage.objects;
CREATE POLICY "public_assets_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'public-assets');

DROP POLICY IF EXISTS "public_assets_staff_upload" ON storage.objects;
DROP POLICY IF EXISTS "public_assets_admin_insert" ON storage.objects;
CREATE POLICY "public_assets_admin_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'public-assets'
    AND (
      EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
          AND coalesce(p.disabled, false) = false
          AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
      )
    )
  );

DROP POLICY IF EXISTS "public_assets_admin_update" ON storage.objects;
CREATE POLICY "public_assets_admin_update" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'public-assets'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
    )
  );

DROP POLICY IF EXISTS "public_assets_admin_delete" ON storage.objects;
CREATE POLICY "public_assets_admin_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'public-assets'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
    )
  );

COMMIT;
