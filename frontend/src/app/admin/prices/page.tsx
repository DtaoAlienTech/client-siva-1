"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/AdminShell";
import { adminApi, json } from "@/lib/admin-api";
import type { AdminProduct } from "@/lib/admin-types";
import { ApiError } from "@/lib/client-api";
import { inr, weightLabel } from "@/lib/format";

const STANDARD = [10, 20, 30, 40, 50, 100, 200, 250, 500, 1000];
const calc = (rate: number, g: number) => Math.max(1, Math.floor((rate * g + 500) / 1000));

export default function PricesPage() {
  const { refreshStats } = useAdmin();
  const [items, setItems] = useState<AdminProduct[] | null>(null);
  const [cats, setCats] = useState<{ slug: string; name: string }[]>([]);
  const [rates, setRates] = useState<Record<string, string>>({});
  const [grams, setGrams] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([adminApi<AdminProduct[]>("/products"), adminApi<{ slug: string; name: string }[]>("/categories")]);
    setItems(p); setCats(c);
    setRates((cur) => {
      const next = { ...cur };
      for (const cat of c) if (next[cat.slug] === undefined) next[cat.slug] = String(p.find((x) => x.category === cat.slug && x.rate_per_kg)?.rate_per_kg ?? "");
      return next;
    });
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (!items) return <p className="ad-empty">Loading…</p>;

  const fail = (ex: unknown) => setMsg({ ok: false, text: ex instanceof ApiError ? (Object.values(ex.fields)[0] ?? ex.message) : "Something went wrong." });

  const saveRate = async (slug: string) => {
    const r = Number(rates[slug]);
    setBusy(slug); setMsg(null);
    try {
      await adminApi(`/price-lines/${slug}/rate`, json("PUT", { rate_per_kg: r > 0 ? r : null }));
      await load(); setMsg({ ok: true, text: r > 0 ? `Rate saved. Every size's price was recalculated at ₹${r} per kg.` : "Rate cleared. Prices are now manual (edit each product)." });
    } catch (ex) { fail(ex); }
    setBusy("");
  };

  const addSize = async (slug: string, g: number) => {
    if (!Number.isInteger(g) || g < 1) { setMsg({ ok: false, text: "Enter the weight in grams (for example 250)." }); return; }
    setBusy(slug); setMsg(null);
    try {
      await adminApi(`/price-lines/${slug}/sizes`, json("POST", { weight_grams: g }));
      setGrams((m) => ({ ...m, [slug]: "" })); await load(); refreshStats();
      setMsg({ ok: true, text: `Added ${weightLabel(g)}. Its stock is 0 — set it on the Stock page.` });
    } catch (ex) { fail(ex); }
    setBusy("");
  };

  return (
    <>
      <div className="ad-top"><div><h1 className="ad-h1">Price list</h1>
        <p className="ad-sub">Enter the price for 1 kg and every size is priced automatically (for example ₹1,500 per kg makes 10 g = ₹15 and 250 g = ₹375).</p></div></div>
      {msg && <p className={msg.ok ? "msg-ok" : "msg-err"} role="status" style={{ marginBottom: "1rem" }}>{msg.text}</p>}

      {cats.map((c) => {
        const sizes = items.filter((p) => p.category === c.slug).sort((a, b) => a.weight_grams - b.weight_grams);
        const have = new Set(sizes.map((s) => s.weight_grams));
        const rate = Number(rates[c.slug]);
        return (
          <div className="ad-box" key={c.slug}>
            <h2>{c.name}</h2>
            <div className="ad-bar">
              <div className="ad-f"><label htmlFor={`r-${c.slug}`}>Price for 1 kg (₹)</label>
                <input id={`r-${c.slug}`} className="inp" style={{ width: 150 }} inputMode="numeric" placeholder="e.g. 1500" value={rates[c.slug] ?? ""}
                       onChange={(e) => setRates((m) => ({ ...m, [c.slug]: e.target.value.replace(/\D/g, "") }))} /></div>
              <button type="button" className="ad-btn" style={{ alignSelf: "flex-end" }} disabled={busy === c.slug} onClick={() => saveRate(c.slug)}>Save &amp; recalculate</button>
            </div>
            <div className="ad-table-wrap" style={{ border: 0 }}>
              <table className="ad-table ad-cardtable">
                <thead><tr><th>Size</th><th className="ad-right">Price now</th><th className="ad-right">After saving</th><th className="ad-right">Stock</th><th>Pricing</th></tr></thead>
                <tbody>
                  {sizes.map((p) => (
                    <tr key={p.id}>
                      <td className="grow"><b>{weightLabel(p.weight_grams)}</b> {!p.is_active && <span className="ad-badge bad">Hidden</span>}</td>
                      <td className="ad-right" data-l="Price">{inr(p.price)}</td>
                      <td className={`ad-right${rate > 0 ? "" : " mc-hide"}`} data-l="New">{rate > 0 ? inr(calc(rate, p.weight_grams)) : "—"}</td>
                      <td className="ad-right" data-l="Stock">{p.stock}</td>
                      <td className="mc-hide"><span className={`ad-badge ${p.rate_per_kg ? "ok" : ""}`}>{p.rate_per_kg ? `Automatic · ₹${p.rate_per_kg}/kg` : "Manual"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ad-bar" style={{ marginTop: "1rem" }}>
              <div className="ad-f"><label htmlFor={`g-${c.slug}`}>Add a size (grams)</label>
                <input id={`g-${c.slug}`} className="inp" style={{ width: 150 }} inputMode="numeric" placeholder="e.g. 250" value={grams[c.slug] ?? ""}
                       onChange={(e) => setGrams((m) => ({ ...m, [c.slug]: e.target.value.replace(/\D/g, "") }))}
                       onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addSize(c.slug, Number(grams[c.slug])); } }} /></div>
              <button type="button" className="ad-btn alt" style={{ alignSelf: "flex-end" }} disabled={busy === c.slug} onClick={() => addSize(c.slug, Number(grams[c.slug]))}>Add size</button>
            </div>
            <div className="ad-tabs" style={{ marginTop: ".4rem" }} aria-label="Quick add standard sizes">
              {STANDARD.filter((g) => !have.has(g)).map((g) => <button key={g} type="button" disabled={busy === c.slug} onClick={() => addSize(c.slug, g)}>+ {weightLabel(g)}</button>)}
            </div>
          </div>
        );
      })}
    </>
  );
}
