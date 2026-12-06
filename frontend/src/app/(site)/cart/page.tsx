import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/server-api";
import CartView from "@/components/CartView";

export const metadata: Metadata = { title: "Shopping Cart", robots: { index: false, follow: false } };

export default async function CartPage() {
  if (!(await getSettings()).ordering_enabled) redirect("/products");
  return <CartView />;
}
