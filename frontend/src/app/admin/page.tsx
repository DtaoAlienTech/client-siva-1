"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { adminApi, fmtDateTime } from "@/lib/admin-api";
import type { AdminStats } from "@/lib/admin-types";
import { inr } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/types";

export default function Dashboard() {
  const { stats: shared } = useAdmin();
  const [stats, setStats] = useState<AdminStats | null>(shared);
  useEffect(() => { adminApi<AdminStats>("/stats").then(setStats).catch(() => {}); }, []);
  if (!stats) return <p className="ad-empty">Loading…</p>;

  return (
    <>
      <div className="ad-top"><div><h1 className="ad-h1">Dashboard</h1><p className="ad-sub">Overview of the store</p></div></div>

      <div className="ad-cards">
        <Link href="/admin/products" className="ad-stat"><span>Products</span><b>{stats.products}</b></Link>
        <Link href="/admin/stock" className={`ad-stat${stats.low_stock.length ? " warn" : ""}`}><span>Low / out of stock</span><b>{stats.low_stock.length}</b></Link>
        <Link href="/admin/messages" className={`ad-stat${stats.unread_messages ? " warn" : ""}`}><span>Unread messages</span><b>{stats.unread_messages}</b></Link>
        <Link href="/admin/orders" className="ad-stat"><span>Orders today</span><b>{stats.orders_today}</b></Link>
        <Link href="/admin/orders" className="ad-stat"><span>All orders</span><b>{stats.orders_total}</b></Link>
        <div className="ad-stat"><span>Order value</span><b>{inr(stats.revenue)}</b></div>
      </div>

      <div className="ad-grid">
        <div className="ad-box">
          <h2>Recent orders</h2>
          {stats.recent_orders.length === 0 ? <p className="ad-muted">No orders yet. Online ordering can be switched on in Settings.</p> : (
            <table className="ad-table"><tbody>
              {stats.recent_orders.map((o) => (
                <tr key={o.order_number}>
                  <td><Link className="lk" href={`/admin/orders/${o.order_number}`}>{o.order_number}</Link><div className="ad-muted">{fmtDateTime(o.created_at)}</div></td>
                  <td>{o.customer_name}<div className="ad-muted">{o.city}</div></td>
                  <td className="ad-right">{inr(o.total)}</td>
                  <td><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>

        <div>
          <div className="ad-box">
            <h2>Needs attention</h2>
            {stats.low_stock.length === 0 ? <p className="ad-muted">All products are well stocked.</p> : (
              <table className="ad-table"><tbody>
                {stats.low_stock.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name} <span className="ad-muted">{p.weight_grams}g</span></td>
                    <td className="ad-right"><span className={`ad-badge ${p.stock === 0 ? "bad" : "s-pending_payment"}`}>{p.stock === 0 ? "Out of stock" : `${p.stock} left`}</span></td>
                  </tr>
                ))}
              </tbody></table>
            )}
            <p style={{ marginTop: ".8rem" }}><Link className="ad-btn alt sm" href="/admin/stock">Update stock</Link></p>
          </div>
          <div className="ad-box">
            <h2>Orders by stage</h2>
            <dl className="ad-dl">
              {(Object.keys(stats.by_status) as OrderStatus[]).map((s) => (
                <div key={s} style={{ display: "contents" }}><dt>{STATUS_LABEL[s]}</dt><dd>{stats.by_status[s]}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </>
  );
}
