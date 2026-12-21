/**
 * Rollback script for Lounge Stock Count UAX-AUD-204333 (21 Dec 2026)
 * 
 * This script restores quantities from the backup file:
   - backups/lounge-stock-before-2026-12-21.json
   - backups/lounge-stock-before-2026-12-21.csv
 * 
 * For each product that was modified in Phase 2, this script:
   - Restores the stock_level to its old value (before the apply)
   - Records the rollback in inventory_stock_change
   - Is idempotent: re-running produces zero further changes
*/

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Configuration
const SUPABASE_URL = 'https://urbanautoexpress.supabase.com';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Audit reference
const AUDIT_REF = 'UAX-AUD-204333';
const AUDIT_DATE = '2026-12-21';
const BACKUP_JSON = 'backups/lounge-stock-before-2026-12-21.json';
const BACKUP_CSV = 'backups/lounge-stock-before-2026-12-21.csv';

// Load backup data from JSON
function loadBackupJson() {
  const raw = fs.readFileSync(BACKUP_JSON, 'utf8');
  const data = JSON.parse(raw);
  return data.products || [];
}

// Load backup data from CSV
function loadBackupCsv() {
  const raw = fs.readFileSync(BACKUP_CSV, 'utf8');
  const lines = raw.trim().split('\n');
  const products = [];
  
  // Skip header
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const parts = line.split(',');
    if (parts.length >= 3) {
      products.push({
        name: parts[0].trim(),
        category: parts[1] ? parts[1].trim() : null,
        unit: parts[2] ? parts[2].trim() : null,
        stock_level: parts[3] ? Number(parts[3].trim()) : null,
        price: parts[4] ? Number(parts[5].trim()) : null,
      });
    }
  }
  return products;
}

// Fetch current inventory from Supabase
async function fetchCurrentInventory() {
  const { data, error } = await supa
    .from('inventory')
    .select('id, name, stock_level, unit')
    .eq('unit', 'LOUNGE')
    .eq('is_active', true)
    .neq('archived', true);
  
  if (error) throw new Error(`Failed to fetch current inventory: ${error.message}`);
  return data || [];
}

// Find a product in the current inventory by name (case/whitespace-insensitive)
function findProductByName(currentProducts, name) {
  const normName = name.toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
  
  for (const p of currentProducts) {
    const pNorm = p.name.toUpperCase()
      .replace(/\s+/g, ' ')
      .replace(/\s+(750|700|1L|1LTR|350|375|1LITRE|750ML|700ML|500ML|330ML|1LTR|TOT|CAN|BOTTLE)\s*$/i, '')
      .trim();
    if (pNorm === normName) {
      return p;
    }
  }
  return null;
}

// Main rollback function
async function rollbackStock() {
  console.log(`=== Lounge Stock Rollback UAX-AUD-204333 ===`);
  console.log(`Date: ${AUDIT_DATE}`);
  console.log('');

  // Load backup data
  const backupProducts = loadBackupJson();
  const backupCsvProducts = loadBackupCsv();
  console.log(`Loaded ${backupProducts.length} products from backup JSON`);
  console.log('');

  // Fetch current inventory
  const currentProducts = await fetchCurrentInventory();
  console.log(`Fetched ${currentProducts.length} Lounge active non-archived products from DB`);
  console.log('');

  // Build a map of backup products by normalized name
  const backupMap = {};
  backupProducts.forEach(p => {
    const norm = `${p.name.toUpperCase().trim()} ${(p.size || '').toUpperCase().trim()}`.replace(/\s+/g, ' ').trim();
    backupMap[norm] = p;
  });

  // Apply rollback: restore stock_level to old values
  const rolledBack = [];
  const failed = [];

  for (const backupPro of backupProducts) {
    const normName = backupPro.name.toUpperCase().trim();
    
    // Find matching product in current inventory
    const currentPro = findProductByName(currentProducts, backupPro.name);
    
    if (!currentPro) {
      failed.push({
        name: backupPro.name,
        reason: 'Product not found in current inventory',
      });
      console.log(`  FAIL: "${backupPro.name}" - not found in current DB`);
      continue;
    }
    
    // Check if stock_level is already the backup value (idempotent)
    if (currentPro.stock_level === backupPro.stock_level) {
      rolledBack.push({
        name: backupPro.name,
        productId: currentPro.id,
        oldStock: currentPro.stock_level,
        newStock: backupPro.stock_level,
        reason: 'Already at backup value - idempotent, no change needed',
      });
      console.log(`  SKIP: "${backupPro.name}" (id=${currentPro.id}) already stock=${currentPro.stock_level}, backup=${backupPro.stock_level}`);
      continue;
    }
    
    // Restore the stock level to the backup value
    try {
      const { error } = await supa
        .from('inventory')
        .update({ stock_level: backupPro.stock_level, updated_at: new Date().toISOString() })
        .eq('id', currentPro.id);
      
      if (error) throw error;
      
      // Record rollback in audit table
      try {
        await supa.from('inventory_stock_change').insert({
          product_id: currentPro.id,
          old_stock: currentPro.stock_level,
          new_stock: backupPro.stock_level,
          delta: backupPro.stock_level - currentPro.stock_level,
          reason: `Rollback stock count ${AUDIT_DATE} – ${AUDIT_REF}`,
          changed_by: 'system-audit',
        });
      } catch (e) {
        console.warn(`  WARN: Could not insert rollback audit entry for ${backupPro.name}: ${e.message}`);
      }
      
      rolledBack.push({
        name: backupPro.name,
        productId: currentPro.id,
        oldStock: currentPro.stock_level,
        newStock: backupPro.stock_level,
        delta: backupPro.stock_level - currentPro.stock_level,
      });
      console.log(`  ROLLBACK: "${backupPro.name}" (id=${currentPro.id}) stock ${currentPro.stock_level} → ${backupPro.stock_level} (delta: ${backupPro.stock_level - currentPro.stock_level})`);
    } catch (e) {
      failed.push({
        name: backupPro.name,
        reason: `DB error: ${e.message}`,
      });
      console.log(`  FAIL: "${backupPro.name}" - ${e.message}`);
    }
  }

  console.log('');
  console.log('=== Rollback Summary ===');
  console.log(`Rolled back:   ${rolledBack.length}`);
  console.log(`Failed:        ${failed.length}`);
  console.log('');

  if (failed.length > 0) {
    console.log('Failed rollbacks:');
    failed.forEach(f => {
      console.log(`  ${f.name}: ${f.reason}`);
    });
  }

  if (rolledBack.length === 0 && failed.length === 0) {
    console.log('No rollback changes needed (all values already match backup).');
  }

  console.log('');
  if (failed.length === 0) {
    console.log('=== ROLLBACK COMPLETED SUCCESSFULLY ===');
  } else {
    console.log(`=== ROLLBACK COMPLETED WITH ${failed.length} FAILURES ===`);
  }
}

// Run the rollback
rollbackStock().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});