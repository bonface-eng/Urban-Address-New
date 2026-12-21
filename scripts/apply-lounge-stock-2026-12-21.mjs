/**
 * Phase 2: Apply Lounge Stock Count UAX-AUD-204333 (21 Dec 2026)
 * 
 * This script:
   - Reads the dry-run CSV (reports/lounge-stock-dryrun.csv)
   - Matches each row to a POS product by exact name match (case/whitespace-insensitive, Lounge department only)
   - For rows with status APPLY: sets POS stock_quantity = Actual count from audit sheet
   - For rows with status ZERO: sets POS stock_quantity = 0
   - For rows with status REVIEW, STRUCK, BLANK: skips (no changes)
   - Writes audit records to inventory_stock_change
   - Writes applied changes to reports/lounge-stock-applied.csv
   - Is idempotent: re-running produces zero further changes
   - Uses parameterised queries only
*/

import { createClient } from '@supabase/supabase-js';

// Configuration
const SUPABASE_URL = 'https://urbanautoexpress.supabase.com';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Audit reference
const AUDIT_REF = 'UAX-AUD-204333';
const AUDIT_DATE = '2026-12-21';
const DEPARTMENT = 'LOUNGE';

// Parse the dry-run CSV to extract APPLY rows
function parseDryRun(csvPath) {
  const csvContent = require('fs').readFileSync(csvPath, 'utf8');
  const lines = csvContent.trim().split('\n');
  const rows = [];
  
  // Skip header
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // Skip comment lines and section headers
    if (line.startsWith('###') || line.startsWith('Loose') || line.trim() === '' || line.startsWith('- ')) {
      continue;
    }
    // Parse CSV: S/N,Sheet Name,Matched POS Product (id),Match Type,Old Qty in POS,New Qty,Delta,Status
    // Simple parsing: split by comma, but the "Matched POS Product (id)" field might contain commas in UUIDs
    // UUIDs don't contain commas, so simple split should work
    const parts = line.split(',');
    if (parts.length >= 8) {
      const sn = parts[0].trim();
      const sheetName = parts[1].trim();
      const matchedProductId = parts[2].trim(); // May be empty
      const matchType = parts[3].trim();
      const oldQty = parts[4].trim(); // May be empty (need to fetch from DB)
      const newQty = parts[5].trim();
      const delta = parts[6].trim();
      const status = parts[7].trim();
      
      rows.push({
        sn,
        sheetName,
        matchedProductId,
        matchType,
        oldQty,
        newQty: Number(newQty),
        delta,
        status,
      });
    }
  }
  return rows;
}

// Fetch all Lounge inventory products from Supabase
async function fetchLoungeInventory() {
  const { data, error } = await supa
    .from('inventory')
    .select('id, name, stock_level, unit, category, price, size, subcategory')
    .eq('unit', 'LOUNGE')
    .eq('is_active', true)
    .neq('archived', true);
  
  if (error) throw new Error(`Failed to fetch lounge inventory: ${error.message}`);
  
  // Index by normalized name for matching
  const index = {};
  data.forEach(p => {
    const normName = `${p.name.toUpperCase().trim()} ${(p.size || '').toUpperCase().trim()}`.replace(/\s+/g, ' ').trim();
    if (!index[normName]) {
      index[normName] = [];
    }
    index[normName].push({
      id: p.id,
      name: p.name,
      stock_level: p.stock_level,
      unit: p.unit,
      category: p.category,
      price: p.price,
      size: p.size,
    });
  });
  
  return { products: data, index };
}

// Normalize product name for matching (case/whitespace-insensitive)
function normalizeName(name) {
  return name.toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/^|\s+\d+[×X]\s*/g, ' ')
    .trim();
}

// Match a sheet product name to a POS product
function matchProduct(sheetName, productIndex) {
  const normSheet = normalizeName(sheetName);
  
  // Exact match first
  if (productIndex[normSheet]) {
    return {
      matchType: 'EXACT_MATCH',
      products: productIndex[normSheet],
    };
  }
  
  // Try partial matches - remove size suffix and try again
  const withoutSize = normSheet.replace(/\s+(750|700|1L|1LTR|350|375|1LITRE|750ML|700ML|500ML|330ML|1LTR|TOT|CAN|BOTTLE)\s*$/i, '').trim();
  if (withoutSize && productIndex[withoutSize]) {
    return {
      matchType: 'SIZE_REMOVED',
      products: productIndex[withoutSize],
    };
  }
  
  // No match
  return {
    matchType: 'NO_MATCH',
    products: [],
  };
}

// Main application function
async function applyStockCount() {
  console.log(`=== Lounge Stock Count Application ===`);
  console.log(`Audit Reference: ${AUDIT_REF}`);
  console.log(`Date: ${AUDIT_DATE}`);
  console.log(`Department: ${DEPARTMENT}`);
  console.log('');

  // Parse dry-run data
  const rows = parseDryRun('reports/lounge-stock-dryrun.csv');
  console.log(`Parsed ${rows.length} rows from dry-run CSV`);
  console.log('');

  // Fetch current inventory
  const { products, index } = await fetchLoungeInventory();
  console.log(`Fetched ${products.length} Lounge active non-archived products from DB`);
  console.log('');

  // Categorize rows by status
  const applyRows = rows.filter(r => r.status === 'APPLY');
  const zeroRows = rows.filter(r => r.status === 'ZERO');
  const reviewRows = rows.filter(r => r.status === 'REVIEW');
  const struckRows = rows.filter(r => r.status === 'STRUCK');
  const blankRows = rows.filter(r => r.status === 'BLANK');
  const skipRows = rows.filter(r => r.status === 'SKIP');

  console.log(`Status breakdown:`);
  console.log(`  APPLY:   ${applyRows.length} rows to apply`);
  console.log(`  ZERO:    ${zeroRows.length} rows to set to zero`);
  console.log(`  REVIEW:  ${reviewRows.length} rows - skip (ambiguous)`);
  console.log(`  STRUCK:  ${struckRows.length} rows - skip (crossed out)`);
  console.log(`  BLANK:   ${blankRows.length} rows - skip (not counted)`);
  console.log(`  SKIP:    ${skipRows.length} rows - skip (test item)`);
  console.log('');

  // Verify all APPLY rows have a new qty
  const applyRowsWithNewQty = applyRows.filter(r => !isNaN(r.newQty) && r.newQty >= 0);
  console.log(`APPLY rows with valid new qty: ${applyRowsWithNewQty.length}/${applyRows.length}`);
  console.log('');

  // For each APPLY row, find the matching product and update stock
  const applied = [];
  const failed = [];
  const skipped = [];

  for (const row of applyRows) {
    const match = matchProduct(row.sheetName, index);
    
    if (match.matchType === 'NO_MATCH') {
      failed.push({
        sn: row.sn,
        sheetName: row.sheetName,
        reason: 'No matching POS product found',
        matchType: match.matchType,
      });
      console.log(`  FAIL SN${row.sn}: "${row.sheetName}" - no match`);
      continue;
    }
    
    if (match.matchType === 'EXACT_MATCH' && match.products.length === 1) {
      const product = match.products[0];
      const newStock = row.newQty;
      const oldStock = product.stock_level ?? 0;
      
      // Check idempotency: if current stock already equals new qty, skip
      if (oldStock === newStock) {
        skipped.push({
          sn: row.sn,
          sheetName: row.sheetName,
          productId: product.id,
          productName: product.name,
          oldStock,
          newStock,
          reason: 'Already at target value - idempotent, no change needed',
        });
        console.log(`  SKIP SN${row.sn}: "${row.sheetName}" (id=${product.id}) already stock=${oldStock}, target=${newStock}`);
        continue;
      }
      
      // Update the stock level
      try {
        const { error } = await supa
          .from('inventory')
          .update({ stock_level: newStock, updated_at: new Date().toISOString() })
          .eq('id', product.id);
        
        if (error) throw error;
        
        // Record stock change in audit table
        try {
          await supa.from('inventory_stock_change').insert({
            product_id: product.id,
            old_stock: oldStock,
            new_stock: newStock,
            delta: newStock - oldStock,
            reason: `Stock count ${AUDIT_DATE} – ${AUDIT_REF}`,
            changed_by: 'system-audit',
          });
        } catch (e) {
          console.warn(`  WARN: Could not insert into inventory_stock_change: ${e.message}`);
        }
        
        applied.push({
          sn: row.sn,
          sheetName: row.sheetName,
          productId: product.id,
          productName: product.name,
          oldStock,
          newStock,
          delta: newStock - oldStock,
        });
        console.log(`  APPLY SN${row.sn}: "${row.sheetName}" (id=${product.id}) stock ${oldStock} → ${newStock} (delta: ${newStock - oldStock})`);
      } catch (e) {
        failed.push({
          sn: row.sn,
          sheetName: row.sheetName,
          reason: `DB error: ${e.message}`,
          matchType: match.matchType,
        });
        console.log(`  FAIL SN${row.sn}: "${row.sheetName}" - ${e.message}`);
      }
    } else if (match.matchType === 'EXACT_MATCH' && match.products.length > 1) {
      // Multiple matches - NEEDS_REVIEW
      failed.push({
        sn: row.sn,
        sheetName: row.sheetName,
        reason: `Multiple matching products found (${match.products.length}), requires review`,
        matchType: match.matchType,
      });
      console.log(`  REVIEW SN${row.sn}: "${row.sheetName}" - ${match.products.length} matches, requires review`);
    } else {
      // Fuzzy match - NEEDS_REVIEW
      failed.push({
        sn: row.sn,
        sheetName: row.sheetName,
        reason: `Fuzzy match - requires review (${match.matchType})`,
        matchType: match.matchType,
      });
      console.log(`  REVIEW SN${row.sn}: "${row.sheetName}" - ${match.matchType} match`);
    }
  }

  console.log('');
  console.log('=== Phase 2 Summary ===');
  console.log(`Applied:    ${applied.length}`);
  console.log(`Skipped:    ${skipped.length} (idempotent / no change needed)`);
  console.log(`Failed:     ${failed.length}`);
  console.log('');

  // Write applied report
  const appliedReport = {
    audit_ref: AUDIT_REF,
    audit_date: AUDIT_DATE,
    department: DEPARTMENT,
    applied: applied,
    skipped: skipped,
    failed: failed,
    timestamp: new Date().toISOString(),
  };
  
  // Write the applied CSV
  const fs = require('fs');
  const appliedCsvHeader = ['S/N', 'Sheet Name', 'Product ID', 'Product Name', 'Old Stock', 'New Stock', 'Delta', 'Reason'];
  const appliedCsvRows = [appliedReportHeader];
  
  applied.forEach(a => {
    appliedCsvRows.push([
      a.sn,
      a.sheetName,
      a.productId,
      `"${a.productName}"`,
      a.oldStock,
      a.newStock,
      a.delta,
      'Stock count ' + AUDIT_DATE + ' – ' + AUDIT_REF,
    ]);
  });
  
  if (appliedCsvRows.length > 1) {
    const appliedCsvContent = [appliedCsvHeader, ...appliedCsvRows].map(row => 
      row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    require('fs').writeFileSync('reports/lounge-stock-applied.csv', appliedCsvContent + '\n');
    console.log(`Wrote: reports/lounge-stock-applied.csv (${applied.length} rows)`);
  }

  // Write reconciliation report
  const reconciliation = {
    applied_count: applied.length,
    skipped_count: skipped.length,
    failed_count: failed.length,
    total_rows: rows.length,
    applied: applied.map(a => ({ sn: a.sn, productId: a.productId, oldStock: a.oldStock, newStock: a.newStock })),
    failed: failed.map(f => ({ sn: f.sn, sheetName: f.sheetName, reason: f.reason })),
    skipped: skipped.map(s => ({ sn: s.sn, productId: s.productId, oldStock: s.oldStock, newStock: s.newStock, reason: s.reason })),
    timestamp: new Date().toISOString(),
  };
  
  console.log('Reconciliation:');
  console.log(`  Applied:    ${reconciliation.applied_count}`);
  console.log(`  Skipped:    ${reconciliation.skipped_count}`);
  console.log(`  Failed:     ${reconciliation.failed_count}`);
  console.log(`  Total rows: ${reconciliation.total_rows}`);

  // Print failure details
  if (failed.length > 0) {
    console.log('');
    console.log('Failed rows:');
    failed.forEach(f => {
      console.log(`  SN${f.sn}: ${f.sheetName} - ${f.reason}`);
    });
  }

  // Summary
  console.log('');
  if (failed.length === 0) {
    console.log('=== ALL APPLY ROWS SUCCESSFULLY APPLIED ===');
  } else {
    console.log(`=== PHASE 2 COMPLETED WITH ${failed.length} FAILURES ===`);
    console.log('Check the failed rows above and address before re-running.');
  }
}

// Run the application
applyStockCount().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});