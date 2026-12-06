"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { useCart } from "./CartProvider";
import ProductImage from "./ProductImage";
import { ApiError } from "@/lib/client-api";
import { inr, productTitle, variantLine } from "@/lib/format";
import type { Cart } from "@/lib/types";

export function OrderSummaryRows({ cart }: { cart: Cart }) {
  return (
    <>
      <div className="sum-row"><span>Subtotal</span><span>{inr(cart.subtotal)}</span></div>
      <div className="sum-row">
        <span>Shipping</span>
        {cart.shipping_fee === 0 ? <span style={{ color: "var(--g)" }}>FREE</span> : <span>{inr(cart.shipping_fee)}</span>}
      </div>
      <div className="sum-row bb"><span>Tax</span><span>Included</span></div>
      <div className="sum-total"><span>Total</span><span>{inr(cart.total)}</span></div>
    </>
  );
}

export function FreeShippingNote({ cart }: { cart: Cart }) {
  if (!cart.count || cart.shipping_fee === 0) return null;
  return <p className="ship-note">Add {inr(cart.amount_to_free_shipping)} more for <strong>FREE shipping</strong></p>;
}

// cart.html
export default function CartView() {
  const { cart, ready, setQty, remove } = useCart();
  const { user } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id); setError("");
    try { await fn(); }
    catch (ex) { setError(ex instanceof ApiError ? ex.message : "Could not update your cart"); }
    finally { setBusy(null); }
  };

  const outOfStock = cart.items.some((i) => !i.in_stock);

  return (
    <section className="section" style={{ paddingTop: "3rem" }}>
      <div className="container">
        <div className="rv" style={{ marginBottom: "2rem" }}>
          <p className="s-eye">Shopping Cart</p>
          <h1 className="s-title">Your Cart</h1>
        </div>

        {!ready ? (
          <p className="empty">Loading your cart…</p>
        ) : cart.items.length === 0 ? (
          <div className="empty">
            <p>Your cart is empty.</p>
            <Link href="/products" className="btn-d">Shop the collection</Link>
          </div>
        ) : (
          <div className="rv cart-grid">
            <div className="cart-items">
              {error && <p className="msg-err" role="alert">{error}</p>}
              {cart.items.map((it) => (
                <div key={it.product_id} className="cat-card ci" style={busy === it.product_id ? { opacity: .6 } : undefined}>
                  <Link href={`/products/${it.slug}`}><ProductImage src={it.image} alt={productTitle(it.name, it.weight_grams)} sizes="100px" cssSized /></Link>
                  <div>
                    <h3><Link href={`/products/${it.slug}`}>{it.name.replace(/\b\w/g, (c) => c.toUpperCase())}</Link></h3>
                    <p className="ci-var">{variantLine(it.weight_grams, it.variant_label).replace(" g", "g")}</p>
                    {!it.in_stock && <p className="f-err">Only {it.max_quantity} left — please reduce quantity</p>}
                    <div className="ci-qty">
                      <button aria-label="Decrease quantity" disabled={!!busy}
                              onClick={() => run(it.product_id, () => setQty(it.product_id, it.quantity - 1))}>−</button>
                      <span>{it.quantity}</span>
                      <button aria-label="Increase quantity" disabled={!!busy || it.quantity >= it.max_quantity}
                              onClick={() => run(it.product_id, () => setQty(it.product_id, it.quantity + 1))}>+</button>
                    </div>
                  </div>
                  <div className="ci-r">
                    <p className="ci-total">{inr(it.line_total)}</p>
                    <button className="ci-rm" disabled={!!busy} onClick={() => run(it.product_id, () => remove(it.product_id))}>Remove</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="cat-card sum">
              <h3>Order Summary</h3>
              <FreeShippingNote cart={cart} />
              <OrderSummaryRows cart={cart} />
              {outOfStock ? (
                <button className="btn-d" disabled>Update cart to continue</button>
              ) : (
                <Link href={user ? "/checkout" : "/login?next=/checkout"} className="btn-d">{user ? "Proceed to Checkout" : "Login & Checkout"}</Link>
              )}
              <Link href="/products" className="sum-back">← Continue Shopping</Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
