import type { SupabaseClient } from '@supabase/supabase-js';
import { customAlphabet } from 'nanoid';

// Tracking codes customers type in: upper-case letters and digits without
// look-alikes (no 0/O, 1/I/L). 10 characters = 31^10 (about 8 x 10^14) codes.
const trackingCode = customAlphabet('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 10);
import type { Order, OrderItem, OrderStatus } from '@/lib/types';

// ─── DB row shapes ────────────────────────────────────────────────────────────

interface OrderRow {
  id: string;
  user_id: string | null;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postal_code: string | null;
  notes: string | null;
  giftWrap: boolean;
  giftMessage: string | null;
  subtotal: number;
  delivery_fee: number;
  gift_wrap_fee: number | null;
  discount_amount: number;
  totalAmount: number;
  coupon_code: string | null;
  payment_method: string;
  status: string;
  created_at: string;
  order_items?: OrderItemRow[];
  order_cod_payments?: { collected_at: string } | null;
}

interface OrderItemRow {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  name: string;
  variantSize: string;
  quantity: number;
  price_at_purchase: number;
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function mapOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    variantId: row.variantId,
    name: row.name,
    variantSize: row.variantSize,
    quantity: row.quantity,
    price_at_purchase: row.price_at_purchase,
  };
}

function mapOrder(row: OrderRow): Order {
  return {
    id: row.id,
    user_id: row.user_id ?? null,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    address: row.address,
    city: row.city,
    postal_code: row.postal_code ?? undefined,
    notes: row.notes ?? undefined,
    giftWrap: row.giftWrap,
    giftMessage: row.giftMessage ?? undefined,
    subtotal: row.subtotal,
    delivery_fee: row.delivery_fee,
    gift_wrap_fee: row.gift_wrap_fee ?? 0,
    discount_amount: row.discount_amount,
    totalAmount: row.totalAmount,
    coupon_code: row.coupon_code ?? undefined,
    payment_method: 'COD',
    status: row.status as OrderStatus,
    createdAt: row.created_at,
    items: row.order_items ? row.order_items.map(mapOrderItem) : undefined,
  };
}

// ─── Query functions ──────────────────────────────────────────────────────────

/**
 * What the checkout may send. Only variant ids and quantities are taken
 * from the cart: prices, names, sizes, totals and the owning user are
 * decided by the database (see supabase/migrations/20261209_*.sql).
 */
export interface CreateOrderInput {
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postal_code?: string;
  notes?: string;
  giftWrap: boolean;
  giftMessage?: string;
  coupon_code?: string;
  items: Array<{ variantId: string; quantity: number }>;
}

/**
 * Create an order through the `create_order_with_stock` Postgres function.
 * It runs in one transaction, locks the variants, prices every line from
 * the database and sets `user_id` from the caller's session.
 *
 * There is deliberately no fallback: if the function is missing, ordering
 * fails instead of writing unpriced or non-atomic orders.
 */
export async function createOrderSafely(
  supabase: SupabaseClient,
  input: CreateOrderInput
): Promise<string> {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Order must contain at least one item');
  }

  const orderId = `ORD-${trackingCode()}`;

  const { error } = await supabase.rpc('create_order_with_stock', {
    p_order_id: orderId,
    p_customer_name: input.customerName,
    p_email: input.email,
    p_phone: input.phone,
    p_address: input.address,
    p_city: input.city,
    p_postal_code: input.postal_code ?? null,
    p_notes: input.notes ?? null,
    p_gift_wrap: input.giftWrap,
    p_gift_message: input.giftMessage ?? null,
    p_coupon_code: input.coupon_code ?? null,
    p_items: input.items.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
    })),
  });

  if (error) throw error;
  return orderId;
}

/**
 * Public tracking view of an order: no address, email, phone or notes.
 * Backed by the `get_order_tracking` Postgres function so guests can look
 * up an order without being allowed to read the `orders` table.
 */
export async function getOrderTracking(
  supabase: SupabaseClient,
  id: string
): Promise<Omit<Order, 'user_id' | 'address' | 'phone' | 'email' | 'postal_code' | 'notes' | 'giftMessage'> | null> {
  const { data, error } = await supabase.rpc('get_order_tracking', {
    p_order_id: id,
  });
  if (error) throw error;
  return data ?? null;
}

/**
 * Fetch a single order by ID with its items joined.
 * Row-level security decides who sees it: the owning customer and admins.
 * Everyone else gets `null`; use `getOrderTracking` for guests.
 */
export async function getOrderById(
  supabase: SupabaseClient,
  id: string
): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      `id, user_id, "customerName", email, phone, address, city,
       postal_code, notes, "giftWrap", "giftMessage",
       subtotal, delivery_fee, gift_wrap_fee, discount_amount, "totalAmount",
       coupon_code, payment_method, status, created_at,
       order_items (id, "orderId", "productId", "variantId", name, "variantSize", quantity, price_at_purchase)`
    )
    .eq('id', id)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  if (!data) return null;

  return mapOrder(data as OrderRow);
}

/**
 * Admin: paginated list of orders with an optional status filter.
 * Returns `{ orders, total }` where `total` is the full unfiltered/filtered count.
 */
export async function getOrdersAdmin(
  supabase: SupabaseClient,
  opts: { status?: OrderStatus; page: number; pageSize: number }
): Promise<{ orders: Order[]; total: number }> {
  const { status, page, pageSize } = opts;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('orders')
    .select(
      `id, user_id, "customerName", email, phone, address, city,
       postal_code, notes, "giftWrap", "giftMessage",
       subtotal, delivery_fee, gift_wrap_fee, discount_amount, "totalAmount",
       coupon_code, payment_method, status, created_at,
       order_cod_payments (collected_at)`,
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error, count } = await query;

  if (error) throw error;

  const orders = ((data ?? []) as unknown as OrderRow[]).map((row) => ({
    ...mapOrder(row),
    cashReceivedAt: row.order_cod_payments?.collected_at ?? null,
  }));
  return { orders, total: count ?? 0 };
}

/**
 * Admin: update the status of an order.
 */
export async function updateOrderStatus(
  supabase: SupabaseClient,
  id: string,
  status: OrderStatus
): Promise<void> {
  const { error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', id);

  if (error) throw error;
}

export async function countOrdersByStatus(supabase: SupabaseClient, status: OrderStatus) {
  const { count, error } = await supabase
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('status', status);
  if (error) throw error;
  return count ?? 0;
}

/**
 * Customer: fetch all orders belonging to a specific user,
 * sorted by `created_at DESC` (most recent first).
 */
export async function getMyOrders(
  supabase: SupabaseClient,
  userId: string
): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      `id, user_id, "customerName", email, phone, address, city,
       postal_code, notes, "giftWrap", "giftMessage",
       subtotal, delivery_fee, gift_wrap_fee, discount_amount, "totalAmount",
       coupon_code, payment_method, status, created_at,
       order_items (id, "orderId", "productId", "variantId", name, "variantSize", quantity, price_at_purchase)`
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  if (!data) return [];

  return (data as OrderRow[]).map(mapOrder);
}
