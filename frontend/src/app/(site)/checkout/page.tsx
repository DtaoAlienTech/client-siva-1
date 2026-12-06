import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/server-api";
import CheckoutForm from "@/components/CheckoutForm";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  if (!(await getSettings()).ordering_enabled) redirect("/products");
  return (
    <section className="section" style={{ paddingTop: "3rem" }}>
      <div className="container">
        <div className="rv" style={{ marginBottom: "2rem" }}>
          <p className="s-eye">Checkout</p>
          <h1 className="s-title">Shipping Details</h1>
        </div>
        <CheckoutForm />
      </div>
    </section>
  );
}
