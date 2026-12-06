"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { adminApi, json, uploadImage } from "@/lib/admin-api";
import type { AdminProduct } from "@/lib/admin-types";
import { ApiError } from "@/lib/client-api";
import { withBase } from "@/lib/base";

type Form = Omit<AdminProduct, "id" | "original_price" | "rate_per_kg"> & { original_price: string; rate_per_kg: string };
const autoPrice = (rate: string, grams: number) => (rate && grams ? Math.max(1, Math.floor((Number(rate) * grams + 500) / 1000)) : 0);

const EMPTY: Form = {
  slug: "", name: "", category: "", weight_grams: 100, variant_label: "", tag: "", price: 0, original_price: "", rate_per_kg: "",
  images: [], short_description: "", description: "", details: { ingredients: "", shelf_life: "", usage: "" },
  rating: 5, review_count: 0, stock: 0, is_featured: false, is_bestseller: false, is_active: true, sort_order: 0,
  meta_title: "", meta_description: "",
};
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export default function ProductForm() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";
  const router = useRouter();
  const [f, setF] = useState<Form | null>(isNew ? EMPTY : null);
  const [cats, setCats] = useState<{ slug: string; name: string }[]>([]);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [err, setErr] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    adminApi<{ slug: string; name: string }[]>("/categories").then((c) => {
      setCats(c);
      setF((cur) => (cur && !cur.category && c[0] ? { ...cur, category: c[0].slug } : cur));
    });
    if (!isNew) {
      adminApi<AdminProduct>(`/products/${id}`).then((p) => setF({ ...p, original_price: p.original_price ? String(p.original_price) : "", rate_per_kg: p.rate_per_kg ? String(p.rate_per_kg) : "" })).catch(() => setErr("Product not found."));
    }
  }, [id, isNew]);

  if (!f) return <p className="ad-empty">{err || "Loading…"}</p>;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((cur) => (cur ? { ...cur, [k]: v } : cur));
  const num = (k: "weight_grams" | "price" | "stock" | "sort_order" | "review_count") => (e: React.ChangeEvent<HTMLInputElement>) => set(k, Number(e.target.value.replace(/\D/g, "")) as never);
  const bad = (k: string) => (fields[k] ? <p className="f-err">{fields[k]}</p> : null);

  const onName = (name: string) => {
    set("name", name);
    if (!slugTouched) set("slug", slugify(`${name} ${f.weight_grams ? f.weight_grams + "g" : ""}`));
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true); setErr("");
    const room = 8 - f.images.length;
    const picked = Array.from(files);
    const problems: string[] = [];
    if (picked.length > room) problems.push(`Only ${room} more photo${room === 1 ? "" : "s"} allowed (max 8).`);
    for (const file of picked.slice(0, room)) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { problems.push(`${file.name}: only JPEG, PNG or WebP.`); continue; }
      if (file.size > 5 * 1024 * 1024) { problems.push(`${file.name}: larger than 5 MB.`); continue; }
      try {
        const url = await uploadImage(file);
        setF((cur) => (cur ? { ...cur, images: [...cur.images, url].slice(0, 8) } : cur));   // keep each photo as soon as it is uploaded
      } catch (ex) { problems.push(`${file.name}: ${ex instanceof ApiError ? ex.message : "upload failed"}`); }
    }
    if (problems.length) setErr(problems.join(" "));
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(""); setFields({});
    const body = { ...f, original_price: f.rate_per_kg ? null : f.original_price ? Number(f.original_price) : null, rate_per_kg: f.rate_per_kg ? Number(f.rate_per_kg) : null, price: f.rate_per_kg ? autoPrice(f.rate_per_kg, f.weight_grams) : f.price };
    try {
      await adminApi(isNew ? "/products" : `/products/${id}`, json(isNew ? "POST" : "PUT", body));
      router.push("/admin/products");
    } catch (ex) {
      if (ex instanceof ApiError) { setErr(ex.message); setFields(ex.fields); } else setErr("Could not save.");
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete “${f.name}” permanently? Past orders keep their details.`)) return;
    try { await adminApi(`/products/${id}`, { method: "DELETE" }); router.push("/admin/products"); }
    catch (ex) { setErr(ex instanceof ApiError ? ex.message : "Could not delete."); }
  };

  return (
    <>
      <div className="ad-top">
        <div><p className="ad-sub"><Link href="/admin/products" className="lk">← Products</Link></p><h1 className="ad-h1">{isNew ? "Add product" : f.name || "Edit product"}</h1></div>
      </div>
      <form className="ad-form" onSubmit={submit}>
        <div className="ad-box ad-form">
          <h2>Basics</h2>
          <div className="ad-row">
            <div className="ad-f"><label htmlFor="n">Name</label><input id="n" className="inp" required value={f.name} onChange={(e) => onName(e.target.value)} />{bad("name")}</div>
            <div className="ad-f"><label htmlFor="c">Category</label>
              <select id="c" className="inp" value={f.category} onChange={(e) => set("category", e.target.value)}>{cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>{bad("category")}</div>
            <div className="ad-f"><label htmlFor="w">Weight (grams)</label><input id="w" className="inp" inputMode="numeric" required value={f.weight_grams || ""} onChange={num("weight_grams")} />{bad("weight_grams")}</div>
            <div className="ad-f"><label htmlFor="v">Variant label</label><input id="v" className="inp" value={f.variant_label} onChange={(e) => set("variant_label", e.target.value)} placeholder="Original, Family pack…" /></div>
          </div>
          <div className="ad-row">
            <div className="ad-f"><label htmlFor="s">Web address (slug)</label><input id="s" className="inp" required value={f.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} /><small>Lowercase letters, numbers and hyphens.</small>{bad("slug")}</div>
            <div className="ad-f"><label htmlFor="t">Badge</label><input id="t" className="inp" value={f.tag} onChange={(e) => set("tag", e.target.value)} placeholder="Bestseller" /></div>
            <div className="ad-f"><label htmlFor="so">Sort order</label><input id="so" className="inp" inputMode="numeric" value={f.sort_order} onChange={num("sort_order")} /><small>Smaller shows first.</small></div>
          </div>
        </div>

        <div className="ad-box ad-form">
          <h2>Price & stock</h2>
          <div className="ad-row">
            <div className="ad-f"><label htmlFor="rk">Rate per kg (₹) — optional</label><input id="rk" className="inp" inputMode="numeric" value={f.rate_per_kg} onChange={(e) => set("rate_per_kg", e.target.value.replace(/\D/g, ""))} placeholder="e.g. 1500" /><small>Fill this and the price is calculated from the weight automatically.</small></div>
            <div className="ad-f"><label htmlFor="p">Price (₹){f.rate_per_kg ? " — automatic" : ""}</label><input id="p" className="inp" inputMode="numeric" required readOnly={!!f.rate_per_kg} value={(f.rate_per_kg ? autoPrice(f.rate_per_kg, f.weight_grams) : f.price) || ""} onChange={num("price")} />{bad("price")}</div>
            {!f.rate_per_kg && <div className="ad-f"><label htmlFor="op">MRP (₹, struck through)</label><input id="op" className="inp" inputMode="numeric" value={f.original_price} onChange={(e) => set("original_price", e.target.value.replace(/\D/g, ""))} />{bad("original_price")}{bad("")}</div>}
            <div className="ad-f"><label htmlFor="st">Stock quantity</label><input id="st" className="inp" inputMode="numeric" value={f.stock} onChange={num("stock")} /></div>
          </div>
          <div className="ad-check">
            <label><input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Show on website</label>
            <label><input type="checkbox" checked={f.is_featured} onChange={(e) => set("is_featured", e.target.checked)} /> Featured (gold border)</label>
            <label><input type="checkbox" checked={f.is_bestseller} onChange={(e) => set("is_bestseller", e.target.checked)} /> Bestseller</label>
          </div>
        </div>

        <div className="ad-box ad-form">
          <h2>Photos</h2>
          <div className="ad-img-list">
            {f.images.map((u, i) => (
              <div className="ad-img" key={u + i}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={withBase(u)} alt="" />
                {i === 0 && <span>Main</span>}
                <button type="button" aria-label="Remove photo" onClick={() => set("images", f.images.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
            {f.images.length < 8 && (
              <label className="ad-up">{uploading ? "Uploading…" : "+ Add photo"}
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => onFiles(e.target.files)} />
              </label>
            )}
          </div>
          <small className="ad-muted">JPEG, PNG or WebP, up to 5 MB each. The first photo is the main one.</small>
          {bad("images")}
        </div>

        <div className="ad-box ad-form">
          <h2>Description</h2>
          <div className="ad-f"><label htmlFor="sd">Short description</label><textarea id="sd" className="inp" rows={2} maxLength={300} value={f.short_description} onChange={(e) => set("short_description", e.target.value)} /></div>
          <div className="ad-f"><label htmlFor="d">Full description</label><textarea id="d" className="inp" rows={5} maxLength={5000} value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
          <div className="ad-row">
            <div className="ad-f"><label htmlFor="di">Ingredients</label><input id="di" className="inp" value={f.details.ingredients} onChange={(e) => set("details", { ...f.details, ingredients: e.target.value })} /></div>
            <div className="ad-f"><label htmlFor="dl">Shelf life</label><input id="dl" className="inp" value={f.details.shelf_life} onChange={(e) => set("details", { ...f.details, shelf_life: e.target.value })} /></div>
            <div className="ad-f"><label htmlFor="du">How to use</label><input id="du" className="inp" value={f.details.usage} onChange={(e) => set("details", { ...f.details, usage: e.target.value })} /></div>
          </div>
        </div>

        {err && <p className="msg-err" role="alert">{err}</p>}
        <div style={{ display: "flex", gap: ".7rem", flexWrap: "wrap" }}>
          <button className="ad-btn" disabled={busy || uploading}>{busy ? "Saving…" : isNew ? "Create product" : "Save changes"}</button>
          <Link href="/admin/products" className="ad-btn alt">Cancel</Link>
          {!isNew && <button type="button" className="ad-btn danger" style={{ marginLeft: "auto" }} onClick={remove}>Delete product</button>}
        </div>
      </form>
    </>
  );
}
