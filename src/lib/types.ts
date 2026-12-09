export type Category = 'Men' | 'Women' | 'Unisex';
export type Concentration = 'EDP' | 'EDT' | 'Parfum';
export type OrderStatus =
  | 'pending'
  | 'confirmed_via_call'
  | 'shipped'
  | 'delivered'
  | 'returned'
  | 'cancelled';
export type UserRole = 'customer' | 'manager' | 'superadmin';

export interface ProductVariant {
  id: string;
  productId: string;
  size: string;
  price: number;
  stock: number;
  sku?: string;
  is_active: boolean;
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
  createdAt: string;
  items?: OrderItem[];
}

export interface Profile {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  role: UserRole;
  created_at: string;
}

export interface UserAddress {
  id: string;
  user_id: string;
  address_line: string;
  city: string;
  state?: string;
  postal_code?: string;
  country: string;
  is_default: boolean;
  created_at: string;
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  comment?: string;
  is_approved: boolean;
  created_at: string;
  profiles?: Pick<Profile, 'first_name'>;
  products?: Pick<Product, 'name'>;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  products?: Product;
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
