/**
 * Centralized Urban Auto Express configuration (ported cleanly from reference-repo).
 */
export const PAYMENT_CONFIG = {
  PAYBILL: '222111',
  ACCOUNT_NO: '035',
  LOUNGE_ACCOUNT_NO: '038',
} as const;

export const BUSINESS_CONTACT = {
  PHONE: '0789622622',
  EMAIL: 'info@urbanautoexpress.com',
} as const;

export function accountNumberForBusiness(type?: string | null): string {
  return String(type || '').toUpperCase() === 'LOUNGE'
    ? PAYMENT_CONFIG.LOUNGE_ACCOUNT_NO
    : PAYMENT_CONFIG.ACCOUNT_NO;
}

export const SYSTEM_CONFIG = {
  BUSINESS: {
    NAME: 'URBAN AUTO EXPRESS',
    LOUNGE_NAME: 'URBAN ADDRESS',
    LEGAL_NAME: 'URBAN AUTO EXPRESS LTD',
    DOMAIN: 'urbanautoexpress.com',
    DEFAULT_BRANCH: 'NAKA CENTER BRANCH',
    DEFAULT_LOCATION: 'NAKURU, KENYA',
    VAT_NUMBER: 'P051234567Z',
  },
  PAYMENT: PAYMENT_CONFIG,
  CURRENCY: 'KES',
  LOCALE: 'en-KE',
} as const;

export type DepartmentUnit = 'LOUNGE' | 'STORE' | 'CARWASH';

export const DEPARTMENT_OPTIONS: ReadonlyArray<{ value: DepartmentUnit; label: string; description: string }> = [
  { value: 'LOUNGE', label: 'Lounge', description: 'Lounge POS, bar, kitchen & dining orders' },
  { value: 'STORE', label: 'Store', description: 'Retail shop & auto accessories counter' },
  { value: 'CARWASH', label: 'Carwash', description: 'Vehicle & carpet detailing bay operations' },
];

export function generateReceiptNumber(department: string, orderId?: string | null): string {
  const dept = String(department || 'GEN').toUpperCase().slice(0, 3);
  const suffix = orderId
    ? String(orderId).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase()
    : Math.random().toString(36).slice(2, 8).toUpperCase();
  const d = new Date();
  const stamp = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `UAX-${dept}-${stamp}-${suffix}`;
}
