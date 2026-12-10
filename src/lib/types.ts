export type Category = 'Men' | 'Women' | 'Unisex';
export type Concentration = 'EDP' | 'EDT' | 'Parfum';
export type OrderStatus =
  | 'pending'
  | 'confirmed_via_call'
  | 'shipped'
  | 'delivered'
  | 'returned'
  | 'cancelled';

export interface ProductVariant {
  id: string;
  productId: string;
  size: string;
  price: number;
  stock: number;
  sku?: string;
  is_active: boolean;
  /** Photo for this size; the product's main photo is used when empty. */
  image_url?: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  category: Category;
  concentration?: Concentration;
  images: string[];
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  is_active: boolean;
  /** Set by the admin's Sold-out switch: shown, but cannot be ordered. */
  sold_out: boolean;
  createdAt: string;
  variants: ProductVariant[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  name: string;
  variantSize: string;
  quantity: number;
  price_at_purchase: number;
}

export interface Order {
  id: string;
  user_id?: string | null;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postal_code?: string;
  notes?: string;
  giftWrap: boolean;
  giftMessage?: string;
  subtotal: number;
  delivery_fee: number;
  gift_wrap_fee: number;
  discount_amount: number;
  totalAmount: number;
  coupon_code?: string;
  payment_method: 'COD';
  status: OrderStatus;
  /** Admin list only. The date the shop recorded receiving the money. */
  cashReceivedAt?: string | null;
  createdAt: string;
  items?: OrderItem[];
}

export interface Coupon {
  id: string;
  code: string;
  discount_percentage: number;
  is_active: boolean;
  expires_at?: string | null;
  created_at?: string;
}

/** The single row of `store_settings`. Every fee the store charges lives here. */
export interface StoreSettings {
  delivery_fee: number;
  free_delivery_threshold: number | null;
  gift_wrap_fee: number;
  max_orders_per_phone_per_day: number;
  updated_at?: string;
}

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  name: string;
  size: string;
  price: number;
  quantity: number;
  image: string;
}
