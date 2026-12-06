"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/AdminShell";
import LocationView from "@/components/admin/LocationView";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { adminApi, fmtDateTime, json } from "@/lib/admin-api";
import type { AdminOrder } from "@/lib/admin-types";
import { ApiError } from "@/lib/client-api";
import { inr, variantLine } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/types";
import { withBase } from "@/lib/base";

const FLOW: OrderStatus[] = ["pending_payment", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"];
const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirm order", packed: "Mark as packed", shipped: "Mark as shipped",
  out_for_delivery: "Out for delivery", delivered: "Mark as delivered",
};

export default function AdminOrder() {
  const { number } = useParams<{ number: string }>();
  const { refreshStats } = useAdmin();
  const [o, setO] = useState<AdminOrder | null>(null);
  const [missing, setMissing] = useState(false);
  const [note, setNote] = useState("");
  const [courier, setCourier] = useState("");
  const [tno, setTno] = useState("");
  const [turl, setTurl] = useState("");
  const [eta, setEta] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = (d: AdminOrder) => {
    setO(d);
    setCourier(d.tracking.courier); setTno(d.tracking.tracking_number); setTurl(d.tracking.tracking_url);
    setEta(d.tracking.expected_delivery ? d.tracking.expected_delivery.slice(0, 10) : "");
  };
  useEffect(() => {
    adminApi<AdminOrder>(`/orders/${number}`).then(apply).catch((e) => { if (e instanceof ApiError && e.status === 404) setMissing(true); });
  }, [number]);

  if (missing) return <p className="ad-empty">Order not found. <Link href="/admin/orders" className="lk">Back to orders</Link></p>;
  if (!o) return <p className="ad-empty">Loading…</p>;

  const idx = FLOW.indexOf(o.status);
  const next = idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  const closed = o.status === "delivered" || o.status === "cancelled";
  const canCancel = !closed && idx <= FLOW.indexOf("packed");
  const needsTracking = next === "shipped";
  const trackingPayload = () => ({
    courier: courier.trim(), tracking_number: tno.trim(), tracking_url: turl.trim(),
    expected_delivery: eta ? new Date(`${eta}T12:00:00+05:30`).toISOString() : null,
  });

  const run = async (fn: () => Promise<AdminOrder>, okText: string) => {
    setBusy(true); setMsg(null);
    try { apply(await fn()); setNote(""); setMsg({ ok: true, text: okText }); refreshStats(); }
    catch (ex) { setMsg({ ok: false, text: ex instanceof ApiError ? (Object.values(ex.fields)[0] ?? ex.message) : "Something went wrong." }); }
    setBusy(false);
  };

  const move = (to: OrderStatus) => {
    if (to === "shipped" && (!courier.trim() || !tno.trim())) { setMsg({ ok: false, text: "Enter the courier name and tracking number before marking as shipped." }); return; }
    if (to === "cancelled" && !window.confirm("Cancel this order? Stock will be returned and the customer is emailed.")) return;
    void run(() => adminApi<AdminOrder>(`/orders/${o.order_number}/status`, json("PATCH", {
      status: to, note: note.trim(), ...(to === "shipped" ? { tracking: trackingPayload() } : {}),
    })), `Order is now “${STATUS_LABEL[to]}”. The customer has been emailed.`);
  };

  const a = o.shipping_address;
  const loc = a.location;
  const gmaps = loc ? `https://www.google.com/maps?q=${loc.lat},${loc.lng}` : "";
  const address = [a.line1, a.line2, a.landmark && `Near ${a.landmark}`, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join(", ");

  return (
    <>
      <div className="ad-top">
        <div>
          <p className="ad-sub"><Link href="/admin/orders" className="lk">← All orders</Link></p>
          <h1 className="ad-h1">{o.order_number}</h1>
          <p className="ad-sub">Placed {fmtDateTime(o.created_at)}</p>
        </div>
        <StatusBadge status={o.status} />
      </div>

      <div className="ad-grid">
        <div>
          <div className="ad-box">
            <h2>Items</h2>
            <table className="ad-items"><tbody>
              {o.items.map((i) => (
                <tr key={i.product_id}>
                  <td style={{ width: 56 }}>{/* eslint-disable-next-line @next/next/no-img-element */}{i.image && <img src={withBase(i.image)} alt="" />}</td>
                  <td><b>{i.name}</b><div className="ad-muted">{variantLine(i.weight_grams, i.variant_label)} · {inr(i.unit_price)} × {i.quantity}</div></td>
                  <td className="ad-right">{inr(i.line_total)}</td>
                </tr>
              ))}
            </tbody></table>
            <div className="ad-sum">
              <span>Subtotal {inr(o.subtotal)}</span><span>Shipping {o.shipping_fee ? inr(o.shipping_fee) : "Free"}</span><b>Total {inr(o.total)}</b>
            </div>
            {o.notes && <p className="ad-muted" style={{ marginTop: ".8rem" }}>Customer note: {o.notes}</p>}
          </div>

          <div className="ad-box">
            <h2>Delivery location</h2>
            <p style={{ fontSize: ".9rem", lineHeight: 1.6, marginBottom: ".8rem" }}>{address}</p>
            {loc ? (
              <>
                <LocationView lat={loc.lat} lng={loc.lng} />
                {loc.formatted_address && <p className="ad-muted" style={{ marginTop: ".6rem" }}>Map address: {loc.formatted_address}</p>}
                <p className="ad-muted">Coordinates: {loc.lat.toFixed(6)}, {loc.lng.toFixed(6)}{loc.accuracy_m ? ` · GPS accuracy ±${Math.round(loc.accuracy_m)} m` : ""}</p>
                <div className="ad-loc-links">
                  <a className="ad-btn alt sm" href={gmaps} target="_blank" rel="noopener noreferrer">Open in Google Maps ↗</a>
                  <a className="ad-btn alt sm" href={`https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lng}`} target="_blank" rel="noopener noreferrer">Directions ↗</a>
                </div>
              </>
            ) : <p className="ad-muted">This order has no map location (placed before the map was added).</p>}
          </div>

          <div className="ad-box">
            <h2>History</h2>
            <ul className="ad-hist">
              {[...o.status_history].reverse().map((h, i) => (
                <li key={i}><time>{fmtDateTime(h.at)}</time><span><b>{STATUS_LABEL[h.status]}</b>{h.note ? ` — ${h.note}` : ""}</span></li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <div className="ad-box">
            <h2>Update status</h2>
            {msg && <p className={msg.ok ? "msg-ok" : "msg-err"} role="status" style={{ marginBottom: ".8rem" }}>{msg.text}</p>}
            {closed ? <p className="ad-muted">This order is {STATUS_LABEL[o.status].toLowerCase()}. No further changes.</p> : (
              <div className="ad-form">
                {needsTracking && <p className="ad-muted">Add the courier details — the customer sees them and gets them by email.</p>}
                {(needsTracking || idx >= FLOW.indexOf("shipped")) && (
                  <>
                    <div className="ad-f"><label htmlFor="cr">Courier</label><input id="cr" className="inp" value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="e.g. DTDC, India Post" /></div>
                    <div className="ad-f"><label htmlFor="tn">Tracking number</label><input id="tn" className="inp" value={tno} onChange={(e) => setTno(e.target.value)} /></div>
                    <div className="ad-f"><label htmlFor="tu">Tracking link (optional)</label><input id="tu" className="inp" type="url" value={turl} onChange={(e) => setTurl(e.target.value)} placeholder="https://…" /></div>
                    <div className="ad-f"><label htmlFor="te">Expected delivery (optional)</label><input id="te" className="inp" type="date" value={eta} onChange={(e) => setEta(e.target.value)} /></div>
                    {!needsTracking && <button type="button" className="ad-btn alt" disabled={busy}
                      onClick={() => run(() => adminApi<AdminOrder>(`/orders/${o.order_number}/tracking`, json("PATCH", trackingPayload())), "Tracking details saved.")}>Save tracking details</button>}
                  </>
                )}
                <div className="ad-f"><label htmlFor="nt">Note for the customer (optional)</label><input id="nt" className="inp" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></div>
                {next && <button type="button" className="ad-btn" disabled={busy} onClick={() => move(next)}>{NEXT_LABEL[next]} →</button>}
                {canCancel && <button type="button" className="ad-btn danger" disabled={busy} onClick={() => move("cancelled")}>Cancel order</button>}
              </div>
            )}
          </div>

          <div className="ad-box">
            <h2>Customer</h2>
            <dl className="ad-dl">
              <dt>Name</dt><dd>{o.customer.name}</dd>
              <dt>Phone</dt><dd><a href={`tel:${o.customer.phone}`} className="lk">{o.customer.phone}</a></dd>
              <dt>Email</dt><dd>{o.customer.email || o.account_email || "—"}</dd>
            </dl>
          </div>

          <div className="ad-box">
            <h2>Payment</h2>
            <p style={{ marginBottom: ".7rem" }}><span className={`ad-badge ${o.payment.status === "paid" ? "ok" : o.payment.status === "pending" ? "" : "bad"}`}>{o.payment.status}</span> <span className="ad-muted">{o.payment.method}</span></p>
            <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
              {o.payment.status !== "paid" && <button type="button" className="ad-btn alt sm" disabled={busy}
                onClick={() => run(() => adminApi<AdminOrder>(`/orders/${o.order_number}/payment`, json("PATCH", { status: "paid", method: "manual" })), "Marked as paid.")}>Mark as paid</button>}
              {o.payment.status === "paid" && <button type="button" className="ad-btn alt sm" disabled={busy}
                onClick={() => run(() => adminApi<AdminOrder>(`/orders/${o.order_number}/payment`, json("PATCH", { status: "pending", method: "manual" })), "Marked as unpaid.")}>Mark as unpaid</button>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
