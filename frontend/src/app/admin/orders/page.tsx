"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { adminApi, fmtDateTime } from "@/lib/admin-api";
import type { OrderList } from "@/lib/admin-types";
import { inr } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/types";

const TABS: (OrderStatus | "")[] = ["", "pending_payment", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"];

export default function OrdersPage() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrderList | null>(null);

  useEffect(() => { const t = setTimeout(() => { setTerm(q); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    const qs = new URLSearchParams({ page: String(page), limit: "20" });
    if (status) qs.set("status", status);
    if (term.trim()) qs.set("q", term.trim());
    let live = true;
    adminApi<OrderList>(`/orders?${qs}`).then((d) => live && setData(d)).catch(() => {});
    return () => { live = false; };
  }, [status, term, page]);

  return (
    <>
      <div className="ad-top"><div><h1 className="ad-h1">Orders</h1><p className="ad-sub">{data ? `${data.total} order${data.total === 1 ? "" : "s"}` : "Loading…"}</p></div></div>
      <div className="ad-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t || "all"} type="button" className={status === t ? "on" : ""} onClick={() => { setStatus(t); setPage(1); }}>
            {t ? STATUS_LABEL[t] : "All"}
          </button>
        ))}
      </div>
      <div className="ad-bar"><input className="inp" type="search" placeholder="Search order no., name, phone, email, city or pincode" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search orders" /></div>

      <div className="ad-table-wrap">
        <table className="ad-table ad-cardtable ad-orders">
          <thead><tr><th>Order</th><th>Customer</th><th>Deliver to</th><th>Items</th><th className="ad-right">Total</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>
            {data?.items.map((o) => (
              <tr key={o.order_number}>
                <td className="grow"><Link className="lk" href={`/admin/orders/${o.order_number}`}>{o.order_number}</Link><div className="ad-muted">{fmtDateTime(o.created_at)}</div></td>
                <td className="mc-order2 grow">{o.customer_name}<div className="ad-muted">{o.customer_phone}</div></td>
                <td className="mc-order3 grow">{o.city}, {o.state} {o.has_location && <span title="Map location saved">📍</span>}</td>
                <td className="mc-hide">{o.item_count}</td>
                <td className="ad-right mc-order4"><b>{inr(o.total)}</b></td>
                <td className="mc-order5"><span className={`ad-badge ${o.payment_status === "paid" ? "ok" : ""}`}>{o.payment_status}</span></td>
                <td className="mc-order1"><StatusBadge status={o.status} /></td>
              </tr>
            ))}
            {data && data.items.length === 0 && <tr><td colSpan={7} className="ad-empty">No orders found.</td></tr>}
          </tbody>
        </table>
      </div>
      {data && data.pages > 1 && (
        <div className="ad-pager">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </>
  );
}
