import type { Order, OrderStatus, StoreSettings } from "./types";

export type OrderSummary = {
  order_number: string;
  created_at: string;
  status: OrderStatus;
  payment_status: string;
  customer_name: string;
  customer_phone: string;
  city: string;
  state: string;
  has_location: boolean;
  item_count: number;
  total: number;
};

export type AdminStats = {
  orders_total: number;
  orders_today: number;
  revenue: number;
  by_status: Record<OrderStatus, number>;
  needs_action: number;
  unread_messages: number;
  products: number;
  low_stock: { id: string; name: string; weight_grams: number; stock: number }[];
  recent_orders: OrderSummary[];
};

export type OrderList = { items: OrderSummary[]; total: number; page: number; pages: number };

export type AdminOrder = Omit<Order, "payment_status"> & {
  account_email: string | null;
  payment: { method: string; status: "pending" | "paid" | "failed" | "refunded" };
};

export type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  weight_grams: number;
  variant_label: string;
  tag: string;
  price: number;
  original_price: number | null;
  rate_per_kg: number | null;
  images: string[];
  short_description: string;
  description: string;
  details: { ingredients: string; shelf_life: string; usage: string };
  rating: number;
  review_count: number;
  stock: number;
  is_featured: boolean;
  is_bestseller: boolean;
  is_active: boolean;
  sort_order: number;
  meta_title: string;
  meta_description: string;
};

export type AdminMessage = {
  id: string; name: string; email: string; phone: string; subject: string;
  message: string; is_read: boolean; created_at: string;
};

export type AdminSettings = StoreSettings;
