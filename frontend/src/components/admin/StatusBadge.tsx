import { STATUS_LABEL } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`ad-badge s-${status}`}>{STATUS_LABEL[status]}</span>;
}
