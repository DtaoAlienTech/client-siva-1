"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useCart } from "./CartProvider";
import { FreeShippingNote, OrderSummaryRows } from "./CartView";
import LocationPicker, { type PickedLocation } from "./LocationPicker";
import ProductImage from "./ProductImage";
import { api, ApiError } from "@/lib/client-api";
import { inr, productTitle } from "@/lib/format";
import { STATES } from "@/lib/india";
import type { Order } from "@/lib/types";

type Form = {
  name: string; phone: string; email: string;
  line1: string; line2: string; landmark: string; city: string; state: string; pincode: string; notes: string;
};

type FieldProps = {
  name: keyof Form; label: string; err?: string; required?: boolean;
  value: string; onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "name">;

function Field({ name, label, err, required = true, value, onChange, ...rest }: FieldProps) {
  return (
    <div className="fld">
      <label htmlFor={`f-${name}`}>{label}{!required && " (optional)"}</label>
      <input id={`f-${name}`} name={name} required={required} value={value} onChange={(e) => onChange(e.target.value)}
             className={`inp${err ? " bad" : ""}`} {...rest} />
      {err && <p className="f-err">{err}</p>}
    </div>
  );
}

export default function CheckoutForm() {
  const router = useRouter();
  const { cart, ready, refresh } = useCart();
  const { user, ready: authReady } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fe, setFe] = useState<Record<string, string>>({});
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const [f, setF] = useState<Form>({
    name: "", phone: "", email: "", line1: "", line2: "", landmark: "", city: "", state: "", pincode: "", notes: "",
  });
  const touched = useRef(new Set<keyof Form>());   // fields the customer typed in themselves
  const prefilled = useRef(false);
  const set = (k: keyof Form) => (v: string) => { touched.current.add(k); setF((p) => ({ ...p, [k]: v })); };

  // login is required to order
  useEffect(() => { if (authReady && !user) router.replace("/login?next=/checkout"); }, [authReady, user, router]);
  useEffect(() => {
    if (user && !prefilled.current) {
      prefilled.current = true;
      setF((p) => ({ ...p, name: user.name, phone: user.phone ?? "", email: user.email ?? "" }));
    }
  }, [user]);

  // The map fills in the address. City/state/pincode always follow the pin; the street and
  // area lines are only suggested while the customer hasn't typed their own.
  const onPlace = useCallback((p: PickedLocation | null) => {
    setLoc(p);
    if (!p) return;
    setError("");
    setF((prev) => ({
      ...prev,
      line1: touched.current.has("line1") ? prev.line1 : p.road,
      line2: touched.current.has("line2") ? prev.line2 : p.area,
      city: p.city || prev.city,
      state: p.state || prev.state,
      pincode: p.pincode || prev.pincode,
    }));
  }, []);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!loc) {
      setError("Please choose your delivery location on the map (use your current location, or search and place the pin).");
      document.getElementById("delivery-location")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const body = {
      customer: { name: f.name.trim(), phone: f.phone.replace(/\D/g, "").slice(-10), email: f.email.trim() || null },
      shipping_address: {
        line1: f.line1.trim(), line2: f.line2.trim(), landmark: f.landmark.trim(),
        city: f.city.trim(), state: f.state, pincode: f.pincode.trim(),
        location: { lat: loc.lat, lng: loc.lng, accuracy_m: loc.accuracy, place_id: loc.placeId, formatted_address: loc.formatted },
      },
      notes: f.notes.trim(),
    };
    setBusy(true); setError(""); setFe({});
    try {
      const order = await api<Order>("/orders", { method: "POST", body: JSON.stringify(body) });
      await refresh();
      router.push(`/order/${order.order_number}?placed=1`);
    } catch (ex) {
      setBusy(false);
      if (ex instanceof ApiError) {
        setError(ex.message);
        // "customer.phone" → "phone", "shipping_address.city" → "city"
        setFe(Object.fromEntries(Object.entries(ex.fields).map(([k, v]) => [k.split(".").pop()!, v])));
        if (ex.status === 409) void refresh();
        if (ex.status === 401) router.replace("/login?next=/checkout");
      } else {
        setError("Could not place your order. Please try again.");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (!authReady || !user) return <p className="empty">Checking your login…</p>;

  if (ready && cart.items.length === 0 && !busy) {
    return (
      <div className="empty">
        <p>Your cart is empty.</p>
        <Link href="/products" className="btn-d">Shop the collection</Link>
      </div>
    );
  }

  return (
    <form className="rv cart-grid" onSubmit={onSubmit}>
      <div className="cat-card form-card">
        {error && <p className="msg-err" role="alert">{error}</p>}
        <h2 className="f-sec" style={{ marginTop: 0 }}>Contact</h2>
        <Field name="name" label="Full Name" autoComplete="name" minLength={2} maxLength={80} value={f.name} onChange={set("name")} err={fe.name} />
        <div className="f-row">
          <Field name="phone" label="Mobile Number" type="tel" inputMode="numeric" autoComplete="tel"
                 placeholder="10-digit mobile" pattern="[+0-9 \-]{10,16}" title="10-digit Indian mobile number"
                 value={f.phone} onChange={set("phone")} err={fe.phone} />
          <Field name="email" label="Email" type="email" autoComplete="email" required={false} value={f.email} onChange={set("email")} err={fe.email} />
        </div>

        <h2 className="f-sec" id="delivery-location">Delivery Location</h2>
        <p style={{ fontSize: ".85rem", color: "var(--gr)", marginTop: "-.4rem" }}>
          Pin your exact delivery spot so the courier can find you easily.
        </p>
        <LocationPicker onChange={onPlace} />

        <h2 className="f-sec">Shipping Address</h2>
        <Field name="line1" label="House / Flat No. & Street" autoComplete="address-line1" minLength={3} maxLength={200}
               placeholder="e.g. 12-3, Temple Street" value={f.line1} onChange={set("line1")} err={fe.line1} />
        <Field name="line2" label="Area / Locality" autoComplete="address-line2" required={false} maxLength={200} value={f.line2} onChange={set("line2")} err={fe.line2} />
        <Field name="landmark" label="Landmark" required={false} maxLength={120} placeholder="Near…" value={f.landmark} onChange={set("landmark")} err={fe.landmark} />
        <div className="f-row">
          <Field name="city" label="City" autoComplete="address-level2" minLength={2} maxLength={80} value={f.city} onChange={set("city")} err={fe.city} />
          <Field name="pincode" label="Pincode" inputMode="numeric" autoComplete="postal-code" pattern="[1-9][0-9]{5}"
                 title="6-digit pincode" maxLength={6} value={f.pincode} onChange={set("pincode")} err={fe.pincode} />
        </div>
        <div className="fld">
          <label htmlFor="f-state">State</label>
          <select id="f-state" name="state" required className={`inp${fe.state ? " bad" : ""}`} value={f.state} onChange={(e) => set("state")(e.target.value)}>
            <option value="" disabled>Select state</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {fe.state && <p className="f-err">{fe.state}</p>}
        </div>
        <div className="fld">
          <label htmlFor="f-notes">Order Notes (optional)</label>
          <textarea id="f-notes" name="notes" rows={2} maxLength={500} className="inp" placeholder="Delivery instructions, etc."
                    value={f.notes} onChange={(e) => set("notes")(e.target.value)} />
        </div>
      </div>

      <div className="cat-card sum">
        <h3>Order Summary</h3>
        <div className="mini">
          {cart.items.map((it) => (
            <div key={it.product_id} className="mini-i">
              <ProductImage src={it.image} alt={productTitle(it.name, it.weight_grams)} sizes="48px" cssSized />
              <div>{it.name.replace(/\b\w/g, (c) => c.toUpperCase())}<small>{it.weight_grams}g × {it.quantity}</small></div>
              <span>{inr(it.line_total)}</span>
            </div>
          ))}
        </div>
        <FreeShippingNote cart={cart} />
        <OrderSummaryRows cart={cart} />
        <button type="submit" className="btn-d" disabled={busy || !ready}>{busy ? "Placing order…" : `Place Order · ${inr(cart.total)}`}</button>
        {!loc && <p className="f-err" style={{ textAlign: "center", marginTop: ".6rem" }}>Choose your delivery location on the map first</p>}
        <p style={{ fontSize: ".75rem", color: "var(--gr)", textAlign: "center", marginTop: ".8rem", lineHeight: 1.6 }}>
          Payment options will be shared after you place the order.
        </p>
        <Link href="/cart" className="sum-back">← Back to Cart</Link>
      </div>
    </form>
  );
}
