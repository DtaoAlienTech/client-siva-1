import type { Product } from "@/lib/types";

export default function StockBadge({ p, className = "" }: { p: Pick<Product, "stock_status" | "stock_left">; className?: string }) {
  const text = p.stock_status === "out" ? "Out of stock"
    : p.stock_status === "low" ? `Only ${p.stock_left} left` : "In stock";
  return <span className={`stk ${p.stock_status} ${className}`}><i aria-hidden="true" />{text}</span>;
}
