"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/AdminShell";
import { adminApi, json } from "@/lib/admin-api";
import type { AdminProduct } from "@/lib/admin-types";
import { ApiError } from "@/lib/client-api";

type Edit = { stock: string; is_active: boolean };

export default function StockPage() {
  const { refreshStats } = useAdmin();
  const [items, setItems] = useState<AdminProduct[] | null>(null);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [adds, setAdds] = useState<Record<string, string>>({});

  const load = useCallback(() => adminApi<AdminProduct[]>("/products").then(setItems), []);
  useEffect(() => { void load(); }, [load]);

  if (!items) return <p className="ad-empty">Loading…</p>;

  const cur = (p: AdminProduct): Edit => edits[p.id] ?? { stock: String(p.stock), is_active: p.is_active };
  const dirty = items.filter((p) => {
    const e = edits[p.id];
    return e && (e.stock !== String(p.stock) || e.is_active !== p.is_active);
  });
  const set = (p: AdminProduct, patch: Partial<Edit>) => { setMsg(null); setEdits((m) => ({ ...m, [p.id]: { ...cur(p), ...patch } })); };

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      for (const p of dirty) {
        const e = edits[p.id];
        const n = Number(e.stock);
        if (!Number.isInteger(n) || n < 0) throw new ApiError(`Enter a whole number (0 or more) for ${p.name} ${p.weight_grams}g.`, 422);
        await adminApi(`/products/${p.id}/stock`, json("PATCH", { stock: n, is_active: e.is_active }));
      }
      setEdits({}); await load(); refreshStats();
      setMsg({ ok: true, text: `Saved ${dirty.length} product${dirty.length === 1 ? "" : "s"}. The website is updated.` });
    } catch (ex) {
      setMsg({ ok: false, text: ex instanceof ApiError ? ex.message : "Could not save." });
    }
    setBusy(false);
  };

  const addStock = async (p: AdminProduct) => {
    const n = Number(adds[p.id]);
    if (!Number.isInteger(n) || n < 1) { setMsg({ ok: false, text: "Enter how many units to add (1 or more)." }); return; }
    setMsg(null);
    try {
      const u = await adminApi<AdminProduct>(`/products/${p.id}/stock/add`, json("POST", { amount: n }));
      setItems((l) => l && l.map((x) => (x.id === p.id ? u : x)));
      setEdits((m) => { const { [p.id]: _drop, ...rest } = m; return rest; });   // row now shows the new total
      setAdds((m) => ({ ...m, [p.id]: "" }));
      setMsg({ ok: true, text: `Added ${n} to ${p.name} ${p.weight_grams}g. New stock: ${u.stock}. The website is updated.` });
      refreshStats();
    } catch (ex) { setMsg({ ok: false, text: ex instanceof ApiError ? ex.message : "Could not add stock." }); }
  };

  return (
    <>
      <div className="ad-top">
        <div><h1 className="ad-h1">Stock</h1><p className="ad-sub">Use “Add stock” when new units arrive, or change the total quantity and press Save. The website shows “In stock”, “Only N left” (10 or fewer) or “Out of stock”.</p></div>
        <button className="ad-btn" disabled={busy || dirty.length === 0} onClick={save}>{busy ? "Saving…" : dirty.length ? `Save ${dirty.length} change${dirty.length === 1 ? "" : "s"}` : "Save"}</button>
      </div>
      {msg && <p className={msg.ok ? "msg-ok" : "msg-err"} role="status" style={{ marginBottom: "1rem" }}>{msg.text}</p>}
      <div className="ad-table-wrap">
        <table className="ad-table ad-cardtable">
          <thead><tr><th>Product</th><th>Shown on site as</th><th>Current stock</th><th>Add stock</th><th>Visible</th></tr></thead>
          <tbody>
            {items.map((p) => {
              const e = cur(p);
              const n = Number(e.stock);
              const label = !e.is_active ? "Hidden" : n <= 0 ? "Out of stock" : n <= 10 ? `Only ${n} left` : "In stock";
              const cls = !e.is_active ? "" : n <= 0 ? "bad" : n <= 10 ? "s-pending_payment" : "ok";
              return (
                <tr key={p.id}>
                  <td className="grow"><b>{p.name}</b> <span className="ad-muted">{p.weight_grams}g{p.variant_label ? ` · ${p.variant_label}` : ""}</span></td>
                  <td className="mc-right"><span className={`ad-badge ${cls}`}>{label}</span></td>
                  <td data-l="Stock">
                    <div style={{ display: "flex", gap: ".3rem", alignItems: "center" }}>
                      <button type="button" className="ad-btn alt sm" aria-label={`Decrease ${p.name}`} onClick={() => set(p, { stock: String(Math.max(0, (Number.isFinite(n) ? n : 0) - 1)) })}>−</button>
                      <input className="inp" style={{ width: 90, textAlign: "center" }} inputMode="numeric" aria-label={`Stock for ${p.name} ${p.weight_grams}g`}
                             value={e.stock} onChange={(ev) => set(p, { stock: ev.target.value.replace(/\D/g, "") })} />
                      <button type="button" className="ad-btn alt sm" aria-label={`Increase ${p.name}`} onClick={() => set(p, { stock: String((Number.isFinite(n) ? n : 0) + 1) })}>+</button>
                    </div>
                  </td>
                  <td data-l="Add stock">
                    <div style={{ display: "flex", gap: ".4rem", alignItems: "center" }}>
                      <input className="inp" style={{ width: 90 }} inputMode="numeric" placeholder="e.g. 50" aria-label={`Units to add to ${p.name} ${p.weight_grams}g`}
                             value={adds[p.id] ?? ""} onChange={(ev) => setAdds((m) => ({ ...m, [p.id]: ev.target.value.replace(/\D/g, "") }))}
                             onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); void addStock(p); } }} />
                      <button type="button" className="ad-btn sm" onClick={() => addStock(p)}>Add</button>
                    </div>
                  </td>
                  <td className="full"><label className="ad-check"><span style={{ display: "flex", gap: ".45rem", alignItems: "center" }}>
                    <input type="checkbox" checked={e.is_active} onChange={(ev) => set(p, { is_active: ev.target.checked })} /> Show on website</span></label></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
