import type { OrderStatus } from "./types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Order placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Steps shown in the tracking timeline, in order. */
export const STEPS: { status: OrderStatus; label: string; hint: string }[] = [
  { status: "pending_payment", label: "Order placed", hint: "We have received your order" },
  { status: "confirmed", label: "Confirmed", hint: "Your order is confirmed" },
  { status: "packed", label: "Packed", hint: "Carefully packed with devotion" },
  { status: "shipped", label: "Shipped", hint: "Handed over to the courier" },
  { status: "out_for_delivery", label: "Out for delivery", hint: "Arriving today" },
  { status: "delivered", label: "Delivered", hint: "Delivered to you" },
];
