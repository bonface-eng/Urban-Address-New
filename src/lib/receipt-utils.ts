import { accountNumberForBusiness, BUSINESS_CONTACT, PAYMENT_CONFIG, SYSTEM_CONFIG } from './business-config';

export interface ReceiptItem {
  productId?: string;
  id?: string;
  name: string;
  price: number;
  quantity: number;
  category?: string;
  notes?: string;
}

export interface ReceiptData {
  id: string;
  receiptNumber?: string;
  type: 'LOUNGE' | 'STORE' | 'CARWASH' | string;
  jobType?: 'VEHICLE' | 'CARPET' | string | null;
  status?: string;
  items: ReceiptItem[];
  subtotal?: number;
  discount?: number;
  tax?: number;
  tip?: number;
  total: number;
  paymentMethod?: string | null;
  paymentRef?: string | null;
  cashTendered?: number | null;
  changeDue?: number | null;
  balanceDue?: number | null;
  cashierName?: string | null;
  attendantName?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  tableNumber?: string | null;
  plateNumber?: string | null;
  vehicleMake?: string | null;
  vehicleModel?: string | null;
  vehicleColor?: string | null;
  carpetDimensions?: string | null;
  branchId?: string | null;
  branchName?: string | null;
  branchLocation?: string | null;
  timestamp?: number;
  createdAt?: string;
  isReprint?: boolean;
  reprintCount?: number;
}

function center(text: string, cols: number): string {
  if (text.length >= cols) return text.slice(0, cols);
  const pad = Math.floor((cols - text.length) / 2);
  return ' '.repeat(pad) + text;
}

function row(left: string, right: string, cols: number): string {
  const space = Math.max(1, cols - left.length - right.length);
  return `${left}${' '.repeat(space)}${right}`;
}

export function formatMoneyPlain(value: number | null | undefined): string {
  return (Number(value) || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/**
 * Character-aligned thermal receipt generator for POS-80 (42 cols) and POS-58 (32 cols).
 * Adapted cleanly from reference-repo/src/lib/receipt-utils.ts.
 */
export function generateReceiptTxt(data: ReceiptData, paperWidth: 58 | 80 = 80): string {
  const cols = paperWidth === 58 ? 32 : 42;
  const sep = '-'.repeat(cols);
  const dsep = '='.repeat(cols);

  const isCarwash = String(data.type).toUpperCase() === 'CARWASH';
  const isLounge = String(data.type).toUpperCase() === 'LOUNGE';
  const isCarpet = String(data.jobType || '').toUpperCase() === 'CARPET';
  const isUnpaid = data.status === 'PENDING' || data.status === 'DRAFT' || !data.status;

  const brandHeader = isLounge
    ? SYSTEM_CONFIG.BUSINESS.LOUNGE_NAME
    : SYSTEM_CONFIG.BUSINESS.NAME;
  const branchName = (data.branchName || SYSTEM_CONFIG.BUSINESS.DEFAULT_BRANCH).toUpperCase();
  const location = (data.branchLocation || SYSTEM_CONFIG.BUSINESS.DEFAULT_LOCATION).toUpperCase();
  const paybill = PAYMENT_CONFIG.PAYBILL;
  const accountNo = accountNumberForBusiness(data.type);

  const dateObj = new Date(data.timestamp || Date.now());
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${pad2(dateObj.getDate())}/${pad2(dateObj.getMonth() + 1)}/${dateObj.getFullYear()}`;
  const timeStr = `${pad2(dateObj.getHours())}:${pad2(dateObj.getMinutes())}`;
  const refId = data.receiptNumber || data.id;

  const lines: string[] = [];
  const topTag = data.isReprint
    ? '-- REPRINT / DUPLICATE COPY --'
    : isUnpaid
      ? '-- PROVISIONAL BILL - NOT PAID --'
      : '-- PAID RECEIPT --';

  lines.push(center(topTag, cols));
  lines.push('');
  lines.push(center(brandHeader, cols));
  lines.push(center(branchName, cols));
  lines.push(center(location, cols));
  lines.push(center(`TEL: ${BUSINESS_CONTACT.PHONE}`, cols));
  lines.push(center(`PIN: ${SYSTEM_CONFIG.BUSINESS.VAT_NUMBER}`, cols));
  lines.push(center(`PAYBILL: ${paybill} ACC: ${accountNo}`, cols));
  lines.push('');
  lines.push(dsep);

  const title = isCarwash
    ? isCarpet ? 'CARPET SERVICE RECEIPT' : isUnpaid ? 'SERVICE QUOTATION' : 'CAR WASH RECEIPT'
    : isLounge
      ? isUnpaid ? 'LOUNGE BILL QUOTATION' : 'LOUNGE SALES RECEIPT'
      : isUnpaid ? 'RETAIL QUOTATION' : 'RETAIL SALES RECEIPT';
  lines.push(center(title, cols));
  lines.push(dsep);

  lines.push(`REF NO : ${refId}`);
  lines.push(`DATE   : ${dateStr}  TIME: ${timeStr}`);
  lines.push(`DEPT   : ${String(data.type || 'POS').toUpperCase()}`);
  if (data.cashierName) lines.push(`CASHIER: ${data.cashierName.toUpperCase()}`);
  if (isLounge && data.tableNumber) lines.push(`TABLE  : ${data.tableNumber}`);
  if (isCarwash && data.attendantName) lines.push(`ATTEND : ${data.attendantName.toUpperCase()}`);
  if (isCarwash && data.plateNumber) lines.push(`${isCarpet ? 'REF    ' : 'PLATE  '}: ${data.plateNumber.toUpperCase()}`);
  if (isCarwash && !isCarpet && (data.vehicleMake || data.vehicleModel)) {
    lines.push(`VEHICLE: ${[data.vehicleMake, data.vehicleModel].filter(Boolean).join(' ').toUpperCase()}`);
  }
  if (isCarwash && !isCarpet && data.vehicleColor) lines.push(`COLOUR : ${data.vehicleColor.toUpperCase()}`);
  if (isCarwash && isCarpet && data.carpetDimensions) lines.push(`SIZE   : ${data.carpetDimensions.toUpperCase()}`);
  if (data.customerName) lines.push(`CLIENT : ${data.customerName.toUpperCase()}`);
  if (data.customerPhone) lines.push(`PHONE  : ${data.customerPhone}`);

  lines.push(sep);
  const nameCol = cols === 32 ? 15 : 22;
  lines.push(row('ITEM'.padEnd(nameCol) + ' QTY', 'TOTAL', cols));
  lines.push(sep);

  for (const item of data.items || []) {
    const qty = Number(item.quantity) || 1;
    const price = Number(item.price) || 0;
    const lineTotal = formatMoneyPlain(qty * price);
    const label = `${(item.name || 'Item').slice(0, nameCol)}`.padEnd(nameCol);
    lines.push(row(`${label} ${String(qty).padStart(3)}`, lineTotal, cols));
    if (price > 0) {
      lines.push(`  @ KES ${formatMoneyPlain(price)} ea`);
    }
    if (item.notes) {
      lines.push(`  * ${item.notes}`);
    }
  }

  lines.push(sep);
  const discount = Number(data.discount) || 0;
  const subtotal = data.subtotal !== undefined
    ? Number(data.subtotal)
    : Number(data.total || 0) + discount;
  if (discount > 0) {
    lines.push(row('SUBTOTAL', `KES ${formatMoneyPlain(subtotal)}`, cols));
    lines.push(row('DISCOUNT', `-KES ${formatMoneyPlain(discount)}`, cols));
  }
  if (Number(data.tax) > 0) lines.push(row('TAX', `KES ${formatMoneyPlain(data.tax)}`, cols));
  if (Number(data.tip) > 0) lines.push(row('TIP', `KES ${formatMoneyPlain(data.tip)}`, cols));
  lines.push(row(isUnpaid ? 'TOTAL DUE' : 'GRAND TOTAL', `KES ${formatMoneyPlain(data.total)}`, cols));

  if (!isUnpaid && data.paymentMethod) {
    lines.push(row('PAYMENT', data.paymentMethod.toUpperCase(), cols));
    if (data.paymentRef) {
      lines.push(row('MPESA/REF', data.paymentRef.toUpperCase(), cols));
    }
    if (data.paymentMethod.toUpperCase() === 'CASH' && data.cashTendered != null) {
      lines.push(row('TENDERED', `KES ${formatMoneyPlain(data.cashTendered)}`, cols));
      lines.push(row('CHANGE', `KES ${formatMoneyPlain(data.changeDue || 0)}`, cols));
    }
    if (Number(data.balanceDue) > 0) {
      lines.push(row('BALANCE', `KES ${formatMoneyPlain(data.balanceDue)}`, cols));
    }
  }

  lines.push(sep);
  lines.push('');
  lines.push(center(data.isReprint ? 'STATUS: *** REPRINT COPY ***' : isUnpaid ? 'STATUS: QUOTATION - NOT PAID' : 'STATUS: *** PAID ***', cols));
  lines.push(center('THANK YOU FOR YOUR PATRONAGE', cols));
  lines.push(center(SYSTEM_CONFIG.BUSINESS.LEGAL_NAME, cols));
  lines.push('');
  return lines.join('\n');
}
