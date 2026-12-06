"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { api, ApiError } from "@/lib/client-api";
import { inr } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/order-status";
import type { Order, User } from "@/lib/types";

export default function AccountView() {
  const router = useRouter();
  const { user, ready, setUser, logout } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);   // set while logging out so we go home, not to /login

  useEffect(() => { if (ready && !user && !leaving.current) router.replace("/login?next=/account"); }, [ready, user, router]);
  useEffect(() => {
    if (!user) return;
    setName(user.name); setPhone(user.phone ?? "");
    api<Order[]>("/orders").then(setOrders).catch(() => setOrders([]));
  }, [user]);

  if (!ready || !user) return <p className="empty">Loading…</p>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      const u = await api<User>("/auth/me", { method: "PATCH", body: JSON.stringify({ name, phone: phone.trim() || null }) });
      setUser(u); setMsg({ ok: true, text: "Profile saved." });
    } catch (ex) {
      setMsg({ ok: false, text: ex instanceof ApiError ? (ex.fields.phone || ex.fields.name || ex.message) : "Could not save." });
    } finally { setBusy(false); }
  };

  return (
    <div className="rv cart-grid" style={{ gridTemplateColumns: "1fr 2fr" }}>
      <div>
        <form className="cat-card form-card" onSubmit={save}>
          <h2 className="f-sec" style={{ marginTop: 0 }}>Hello, {user.name.split(" ")[0]}</h2>
          {msg && <p className={msg.ok ? "msg-ok" : "msg-err"} role="status">{msg.text}</p>}
          <div className="fld"><label htmlFor="a-email">Email{user.email_verified ? " ✓ verified" : ""}</label>
            <input id="a-email" className="inp" value={user.email ?? "—"} disabled /></div>
          <div className="fld"><label htmlFor="a-name">Name</label>
            <input id="a-name" className="inp" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="fld"><label htmlFor="a-phone">Mobile (optional, used for delivery)</label>
            <input id="a-phone" className="inp" type="tel" inputMode="numeric" maxLength={16} placeholder="10-digit mobile" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <button className="btn-d" type="submit" style={{ justifyContent: "center" }} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className="lnk" style={{ alignSelf: "center" }}
                  onClick={async () => { leaving.current = true; await logout(); router.push("/"); }}>Logout</button>
        </form>
      </div>

      <div>
        <h2 className="f-sec" style={{ marginTop: 0, marginBottom: "1rem" }}>My Orders</h2>
        {orders === null ? <p className="empty">Loading orders…</p> : orders.length === 0 ? (
          <div className="empty cat-card" style={{ cursor: "default" }}>
            <p>You haven&apos;t placed any orders yet.</p>
            <Link href="/products" className="btn-d">Shop the collection</Link>
          </div>
        ) : (
          <div className="cart-items">
            {orders.map((o) => (
              <Link key={o.order_number} href={`/order/${o.order_number}`} className="cat-card oc-row">
                <div>
                  <strong>{o.order_number}</strong>
                  <small>{new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    {" · "}{o.items.map((i) => `${i.name} ${i.weight_grams}g × ${i.quantity}`).join(", ")}</small>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span className={`pill${o.status === "delivered" ? " ok" : o.status === "cancelled" ? " bad" : ""}`}>{STATUS_LABEL[o.status]}</span>
                  <p className="ci-total" style={{ marginTop: ".4rem" }}>{inr(o.total)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
