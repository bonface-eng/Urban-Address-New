export type CartLine = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  category: string;
  department?: string | null;
  serviceType?: string | null;
  stockLevel?: number;
  trackStock?: boolean;
};

export function cartTotal(items: CartLine[], discount = 0) {
  const subtotal = items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0);
  const d = Math.max(0, Math.min(subtotal, Number(discount) || 0));
  return { subtotal, discount: d, total: Math.max(0, subtotal - d) };
}

export function makeId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
