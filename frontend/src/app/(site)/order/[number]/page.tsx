import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import OrderTimeline from "@/components/OrderTimeline";
import ProductImage from "@/components/ProductImage";
import { inr, productTitle } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/order-status";
import { getOrder } from "@/lib/server-api";

export const metadata: Metadata = { title: "Order Details", robots: { index: false, follow: false } };

type Props = { params: Promise<{ number: string }>; searchParams: Promise<{ placed?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ number }, { placed: justPlaced }] = await Promise.all([params, searchParams]);
  const result = await getOrder(number);
  if ("error" in result) {
    if (result.error === "login") redirect(`/login?next=/order/${number}`);
    notFound();
  }
  const order = result.order;
  const a = order.shipping_address;
  const date = new Date(order.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  return (
    <section className="section" style={{ paddingTop: "4rem" }}>
      <div className="container oc">
        <div className="rv ph-3">
          {justPlaced ? (
            <>
              <p className="s-eye">Thank you, {order.customer.name.split(" ")[0]}</p>
              <h1 className="s-title">Your order is placed</h1>
              <p className="s-sub" style={{ marginBottom: 0 }}>
                We&apos;ll contact you on {order.customer.phone} to confirm payment and delivery.
              </p>
            </>
          ) : (
            <>
              <p className="s-eye">Order details</p>
              <h1 className="s-title">{order.order_number}</h1>
            </>
          )}
        </div>

        <div className="rv cat-card oc-box" style={{ marginBottom: "1.5rem" }}>
          <h2 className="f-sec" style={{ marginTop: 0, marginBottom: "1.2rem" }}>Track your order</h2>
          <OrderTimeline order={order} />
        </div>

        <div className="rv cat-card oc-box">
          <div className="oc-meta">
            <div><p>Order number</p><strong>{order.order_number}</strong></div>
            <div><p>Placed on</p><strong>{date}</strong></div>
            <div><p>Status</p><span className="pill">{STATUS_LABEL[order.status]}</span></div>
          </div>

          <div className="mini">
            {order.items.map((it) => (
              <div key={it.product_id} className="mini-i">
                <ProductImage src={it.image} alt={productTitle(it.name, it.weight_grams)} sizes="48px" cssSized />
                <div>{it.name.replace(/\b\w/g, (c) => c.toUpperCase())}<small>{it.weight_grams}g × {it.quantity}</small></div>
                <span>{inr(it.line_total)}</span>
              </div>
            ))}
          </div>
          <div className="sum-row"><span>Subtotal</span><span>{inr(order.subtotal)}</span></div>
          <div className="sum-row bb"><span>Shipping</span>{order.shipping_fee ? <span>{inr(order.shipping_fee)}</span> : <span style={{ color: "var(--g)" }}>FREE</span>}</div>
          <div className="sum-total"><span>Total</span><span>{inr(order.total)}</span></div>

          <div className="oc-meta" style={{ marginTop: "1rem", marginBottom: 0 }}>
            <div>
              <p>Delivering to</p>
              <strong style={{ fontWeight: 400, lineHeight: 1.7, fontSize: ".9rem", display: "block" }}>
                {order.customer.name} · {order.customer.phone}<br />
                {a.line1}{a.line2 && <>, {a.line2}</>}<br />
                {a.landmark && <>{a.landmark}<br /></>}
                {a.city}, {a.state} – {a.pincode}
              </strong>
              {a.location && (
                <a href={`https://www.google.com/maps?q=${a.location.lat},${a.location.lng}`} target="_blank" rel="noopener noreferrer"
                   style={{ color: "var(--g)", fontWeight: 600, fontSize: ".82rem", display: "inline-block", marginTop: ".5rem" }}>
                  View delivery pin on map ↗
                </a>
              )}
            </div>
            {order.notes && <div><p>Notes</p><strong style={{ fontWeight: 400, fontSize: ".9rem" }}>{order.notes}</strong></div>}
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: "2rem", display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/account" className="btn-d">My Orders</Link>
          <Link href="/products" className="btn-lk" style={{ alignSelf: "center" }}>Continue Shopping →</Link>
        </div>
      </div>
    </section>
  );
}
