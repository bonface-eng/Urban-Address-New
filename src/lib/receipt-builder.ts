import { generateReceiptNumber } from './business-config';
import type { ReceiptData, ReceiptItem } from './receipt-utils';
import { num } from './utils';

export type StoredOrderLike = {
  id: string;
  type?: string | null;
  job_type?: string | null;
  department?: string | null;
  status?: string | null;
  total?: number | null;
  discount?: number | null;
  tax?: number | null;
  tip?: number | null;
  payment_method?: string | null;
  payment_ref?: string | null;
  payment_receipt?: string | null;
  cash_tendered?: number | null;
  change_due?: number | null;
  cashier_name?: string | null;
  attendant_name?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  table_number?: string | null;
  plate_number?: string | null;
  vehicle_make?: string | null;
  vehicle_model?: string | null;
  vehicle_color?: string | null;
  carpet_dimensions?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  timestamp_ms?: number | null;
  created_at?: string | null;
  items?: unknown;
};

/**
 * Safely builds a ReceiptData payload from a stored database order row
 * (read-only, never relies on transient cart state).
 */
export function buildReceiptFromOrder(
  order: StoredOrderLike,
  options: { isReprint?: boolean } = {}
): ReceiptData {
  const department = String(order.type || order.department || 'STORE').toUpperCase();
  const rawItems = Array.isArray(order.items) ? order.items : [];
  const items: ReceiptItem[] = rawItems.map((entry, idx) => {
    const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    return {
      productId: String(obj.productId || obj.id || `line-${idx}`),
      name: String(obj.name || 'Item'),
      price: num(obj.price),
      quantity: Math.max(1, num(obj.quantity, 1)),
      category: typeof obj.category === 'string' ? obj.category : undefined,
      notes: typeof obj.notes === 'string' ? obj.notes : undefined,
    };
  });

  const tsMs = num(order.timestamp_ms);
  const timestamp =
    tsMs > 0
      ? tsMs
      : order.created_at
        ? new Date(order.created_at).getTime() || Date.now()
        : Date.now();

  const discount = num(order.discount);
  const total = num(order.total);
  const computedSubtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const subtotal = computedSubtotal > 0 ? computedSubtotal : total + discount;
  const status = String(order.status || 'PENDING').toUpperCase();

  return {
    id: String(order.id),
    receiptNumber: generateReceiptNumber(department, order.id),
    type: department,
    jobType: order.job_type || null,
    status,
    items,
    subtotal,
    discount,
    tax: num(order.tax),
    tip: num(order.tip),
    total,
    paymentMethod: order.payment_method || null,
    paymentRef: order.payment_ref || order.payment_receipt || null,
    cashTendered: order.cash_tendered != null ? num(order.cash_tendered) : null,
    changeDue: order.change_due != null ? num(order.change_due) : null,
    balanceDue: status === 'PAID' ? 0 : total,
    cashierName: order.cashier_name || null,
    attendantName: order.attendant_name || null,
    customerName: order.customer_name || null,
    customerPhone: order.customer_phone || null,
    tableNumber: order.table_number || null,
    plateNumber: order.plate_number || null,
    vehicleMake: order.vehicle_make || null,
    vehicleModel: order.vehicle_model || null,
    vehicleColor: order.vehicle_color || null,
    carpetDimensions: order.carpet_dimensions || null,
    branchId: order.branch_id || null,
    branchName: order.branch_name || null,
    timestamp,
    isReprint: Boolean(options.isReprint),
  };
}
