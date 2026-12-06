export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  sort_order: number;
};

export type Variant = {
  slug: string;
  weight_grams: number;
  price: number;
  in_stock: boolean;
  current: boolean;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  category_name?: string;
  weight_grams: number;
  variant_label: string;
  tag: string;
  price: number;
  original_price: number | null;
  discount_percent: number;
  images: string[];
  image: string;
  short_description: string;
  description: string;
  details: { ingredients: string; shelf_life: string; usage: string };
  rating: number;
  review_count: number;
  in_stock: boolean;
  stock_status: "in" | "low" | "out";
  stock_left: number | null;
  is_featured: boolean;
  is_bestseller: boolean;
  meta_title: string;
  meta_description: string;
  variants?: Variant[];
};

export type StoreSettings = {
  ordering_enabled: boolean;
  free_shipping_threshold: number;
  shipping_fee: number;
  announcement: string[];
  contact_email: string;
  contact_whatsapp: string;
  contact_phone: string;
  proprietor: string;
  social_facebook: string;
  social_instagram: string;
  social_youtube: string;
  address: string;
};

export type CartItem = {
  product_id: string;
  slug: string;
  name: string;
  weight_grams: number;
  variant_label: string;
  image: string;
  unit_price: number;
  original_price: number | null;
  quantity: number;
  line_total: number;
  in_stock: boolean;
  max_quantity: number;
};

export type Cart = {
  items: CartItem[];
  count: number;
  subtotal: number;
  shipping_fee: number;
  total: number;
  free_shipping_threshold: number;
  amount_to_free_shipping: number;
};

export type User = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  email_verified: boolean;
  has_google: boolean;
};

export type GeoPoint = {
  lat: number;
  lng: number;
  accuracy_m?: number | null;
  place_id?: string;
  formatted_address?: string;
};

export type OrderStatus =
  | "pending_payment" | "confirmed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled";

export type Order = {
  order_number: string;
  items: Omit<CartItem, "original_price" | "in_stock" | "max_quantity">[];
  subtotal: number;
  shipping_fee: number;
  total: number;
  customer: { name: string; phone: string; email: string | null };
  shipping_address: {
    line1: string; line2: string; landmark: string; city: string; state: string; pincode: string;
    location?: GeoPoint | null;
  };
  notes: string;
  status: OrderStatus;
  payment_status: string;
  tracking: {
    courier: string; tracking_number: string; tracking_url: string; expected_delivery: string | null;
  };
  status_history: { status: OrderStatus; at: string; note: string }[];
  created_at: string;
};
