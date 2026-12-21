import { createClient } from '@supabase/supabase-js';

const supa = createClient(
  'https://urbanautoexpress.supabase.com',
  process.env.SUPABASE_ANON_KEY || ''
);

async function main() {
  const { data, error } = await supa
    .from('inventory')
    .select('id, name, category, unit, stock_level, price, size, subcategory, original_name, is_active, archived, needs_review, review_notes, source_ref')
    .eq('unit', 'LOUNGE')
    .eq('is_active', true)
    .neq('archived', true);

  if (error) throw error;
  console.log(`Total Lounge active non-archived products: ${data.length}`);
  console.log('---');
  data.forEach((p, i) => {
    console.log(`${i + 1}. ${p.name} | stock: ${p.stock_level} | size: ${p.size} | cat: ${p.category}`);
  });
}

main().catch(e => { console.error(e.message); process.exit(1); });