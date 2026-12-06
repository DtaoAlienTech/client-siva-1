"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import type { AdminProduct } from "@/lib/admin-types";
import { inr } from "@/lib/format";
import { withBase } from "@/lib/base";

export default function ProductsAdmin() {
  const [items, setItems] = useState<AdminProduct[] | null>(null);
  useEffect(() => { adminApi<AdminProduct[]>("/products").then(setItems).catch(() => {}); }, []);

  return (
    <>
      <div className="ad-top">
        <div><h1 className="ad-h1">Products</h1><p className="ad-sub">{items ? `${items.length} products` : "Loading…"}</p></div>
        <Link href="/admin/products/new" className="ad-btn">+ Add product</Link>
      </div>
      <div className="ad-table-wrap">
        <table className="ad-table ad-cardtable">
          <thead><tr><th></th><th>Product</th><th>Category</th><th className="ad-right">Price</th><th className="ad-right">Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {items?.map((p) => (
              <tr key={p.id}>
                <td style={{ width: 56 }}>{/* eslint-disable-next-line @next/next/no-img-element */}{p.images[0] && <img src={withBase(p.images[0])} alt="" style={{ width: 44, height: 44, objectFit: "contain", background: "var(--card)", borderRadius: 4 }} />}</td>
                <td className="grow"><Link className="lk" href={`/admin/products/${p.id}`}>{p.name}</Link><div className="ad-muted">{p.weight_grams}g{p.variant_label ? ` · ${p.variant_label}` : ""}</div></td>
                <td className="mc-hide">{p.category}</td>
                <td className="ad-right" data-l="Price">{inr(p.price)}</td>
                <td className="ad-right" data-l="Stock">{p.stock}</td>
                <td>
                  <span className={`ad-badge ${p.is_active ? "ok" : "bad"}`}>{p.is_active ? "Visible" : "Hidden"}</span>{" "}
                  {p.is_featured && <span className="ad-badge s-pending_payment">Featured</span>}
                </td>
                <td className="ad-right"><Link className="ad-btn alt sm" href={`/admin/products/${p.id}`}>Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
