import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from './config';

let adminClient: SupabaseClient | null = null;

export function isSupabaseAdminConfigured(): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  return Boolean(SUPABASE_URL && key);
}

/**
 * Server-only Supabase admin client. Never import into client components.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  if (!SUPABASE_URL || !serviceKey) {
    throw new Error('SUPABASE_ADMIN_NOT_CONFIGURED');
  }
  if (!adminClient) {
    adminClient = createClient(SUPABASE_URL, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return adminClient;
}
