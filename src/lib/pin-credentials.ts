/**
 * Server-only staff PIN credential hashing & verification (ported cleanly from reference-repo).
 *
 * Uses per-record random 16-byte salt + scrypt stretching + bounded pepper candidates
 * with timing-safe equality checks. Never logs PINs, salts, hashes, or peppers.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const PIN_HASH_FORMAT = 'scrypt-v2';
const HASH_BYTES = 64;
const BUILTIN_LEGACY_PEPPER = 'uax-terminal-pin-v2';
const PLACEHOLDER_VALUES = new Set(['[SENSITIVE]', 'changeme', 'replace-me', 'todo']);

function readEnv(name: string): string {
  const value = (process.env[name] || '').trim();
  return value && !PLACEHOLDER_VALUES.has(value) ? value : '';
}

export function getActivePinPepper(): string {
  return readEnv('STAFF_PIN_PEPPER') || readEnv('SUPABASE_SERVICE_ROLE_KEY') || BUILTIN_LEGACY_PEPPER;
}

export interface PinPepperCandidate {
  id: string;
  value: string;
}

export function getPinPepperCandidates(): PinPepperCandidate[] {
  const candidates: PinPepperCandidate[] = [];
  const push = (id: string, value: string) => {
    const clean = value.trim();
    if (clean && !candidates.some((c) => c.value === clean)) {
      candidates.push({ id, value: clean });
    }
  };
  push('active', readEnv('STAFF_PIN_PEPPER'));
  const legacyList = readEnv('STAFF_PIN_LEGACY_PEPPERS');
  if (legacyList) {
    legacyList
      .split(',')
      .map((value, index) => ({ id: `configured-legacy-${index + 1}`, value: value.trim() }))
      .forEach(({ id, value }) => push(id, value));
  }
  push('service-role-fallback', readEnv('SUPABASE_SERVICE_ROLE_KEY'));
  push('builtin-legacy', BUILTIN_LEGACY_PEPPER);
  return candidates.length > 0 ? candidates : [{ id: 'builtin-legacy', value: BUILTIN_LEGACY_PEPPER }];
}

function hashWithPepper(pin: string, salt: string, pepper: string): string {
  return scryptSync(pin, salt + pepper, HASH_BYTES).toString('hex');
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function createPinCredential(pin: string): { salt: string; hash: string } {
  if (!isValidPinFormat(pin)) throw new Error('PIN must be 4 to 6 digits.');
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: hashWithPepper(pin, salt, getActivePinPepper()) };
}

export function verifyPinCredential(
  pin: string,
  salt: string,
  expectedHash: string,
): { valid: boolean; pepperId: string | null } {
  if (!salt || !expectedHash || !/^[0-9a-f]+$/i.test(expectedHash)) {
    return { valid: false, pepperId: null };
  }
  const expected = Buffer.from(expectedHash, 'hex');
  if (expected.length !== HASH_BYTES) return { valid: false, pepperId: null };

  let matchedId: string | null = null;
  for (const candidate of getPinPepperCandidates()) {
    const actual = Buffer.from(hashWithPepper(pin, salt, candidate.value), 'hex');
    if (timingSafeEqual(expected, actual)) matchedId = candidate.id;
  }
  return { valid: Boolean(matchedId), pepperId: matchedId };
}

export function pinRateLimitKey(scope: string, value: string, secret: string): string {
  return createHmac('sha256', secret).update(`staff-pin:${scope}:${value}`).digest('hex');
}

export function maskIdentifier(value: string | null | undefined): string {
  const clean = String(value || '').trim();
  if (!clean) return '(none)';
  if (clean.length <= 8) return `${clean.slice(0, 1)}***`;
  return `${clean.slice(0, 4)}...${clean.slice(-4)}`;
}
