"use client";

import { useEffect, useState } from "react";
import { adminApi, json } from "@/lib/admin-api";
import type { AdminSettings } from "@/lib/admin-types";
import { ApiError } from "@/lib/client-api";

export default function SettingsPage() {
  const [s, setS] = useState<AdminSettings | null>(null);
  const [lines, setLines] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { adminApi<AdminSettings>("/settings").then((d) => { setS(d); setLines(d.announcement.join("\n")); }); }, []);
  if (!s) return <p className="ad-empty">Loading…</p>;
  const set = <K extends keyof AdminSettings>(k: K, v: AdminSettings[K]) => setS({ ...s, [k]: v });
  const int = (k: "free_shipping_threshold" | "shipping_fee") => (e: React.ChangeEvent<HTMLInputElement>) => set(k, Number(e.target.value.replace(/\D/g, "")));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const d = await adminApi<AdminSettings>("/settings", json("PUT", { ...s, announcement: lines.split("\n") }));
      setS(d); setLines(d.announcement.join("\n")); setMsg({ ok: true, text: "Saved. The website is updated." });
    } catch (ex) { setMsg({ ok: false, text: ex instanceof ApiError ? (Object.values(ex.fields)[0] ?? ex.message) : "Could not save." }); }
    setBusy(false);
  };

  return (
    <>
      <div className="ad-top"><div><h1 className="ad-h1">Settings</h1><p className="ad-sub">Store-wide options</p></div></div>
      <form className="ad-form" onSubmit={save} style={{ maxWidth: 720 }}>
        <div className="ad-box ad-form">
          <h2>Online ordering</h2>
          <div className="ad-check"><label><input type="checkbox" checked={s.ordering_enabled} onChange={(e) => set("ordering_enabled", e.target.checked)} /> Accept online orders (cart &amp; checkout)</label></div>
          <p className="ad-muted">{s.ordering_enabled
            ? "ON: customers can add to cart, log in and place orders."
            : "OFF (browse-only): visitors see products and stock, and use Enquire / Contact. The cart and checkout are hidden."}</p>
        </div>
        <div className="ad-box ad-form">
          <h2>Shipping (used when ordering is on)</h2>
          <div className="ad-row">
            <div className="ad-f"><label htmlFor="ft">Free shipping from (₹)</label><input id="ft" className="inp" inputMode="numeric" value={s.free_shipping_threshold} onChange={int("free_shipping_threshold")} /></div>
            <div className="ad-f"><label htmlFor="sf">Shipping fee (₹)</label><input id="sf" className="inp" inputMode="numeric" value={s.shipping_fee} onChange={int("shipping_fee")} /></div>
          </div>
        </div>
        <div className="ad-box ad-form">
          <h2>Website</h2>
          <div className="ad-f"><label htmlFor="an">Announcement bar (one message per line, max 6)</label><textarea id="an" className="inp" rows={4} value={lines} onChange={(e) => setLines(e.target.value)} /></div>
          <div className="ad-f"><label htmlFor="pr">Proprietor name</label><input id="pr" className="inp" maxLength={80} value={s.proprietor} onChange={(e) => set("proprietor", e.target.value)} /><small>Shown in the footer and on the About page.</small></div>
          <div className="ad-f"><label htmlFor="ad">Shop address</label><textarea id="ad" className="inp" rows={2} maxLength={300} value={s.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div className="ad-row">
            <div className="ad-f"><label htmlFor="ce">Contact email</label><input id="ce" className="inp" type="email" value={s.contact_email} onChange={(e) => set("contact_email", e.target.value)} /></div>
            <div className="ad-f"><label htmlFor="cp">Phone number(s)</label><input id="cp" className="inp" value={s.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} placeholder="7702876627, 9493156627" /><small>10-digit numbers separated by commas. Shown in the footer, Contact page and “Call” button.</small></div>
            <div className="ad-f"><label htmlFor="cw">WhatsApp number</label><input id="cw" className="inp" value={s.contact_whatsapp} onChange={(e) => set("contact_whatsapp", e.target.value)} placeholder="919876543210" /><small>With country code, digits only. Used for the “Enquire on WhatsApp” button.</small></div>
          </div>
        </div>
        <div className="ad-box ad-form">
          <h2>Social media (footer icons)</h2>
          <div className="ad-row">
            <div className="ad-f"><label htmlFor="sfb">Facebook link</label><input id="sfb" className="inp" type="url" placeholder="https://facebook.com/…" value={s.social_facebook} onChange={(e) => set("social_facebook", e.target.value)} /></div>
            <div className="ad-f"><label htmlFor="sig">Instagram link</label><input id="sig" className="inp" type="url" placeholder="https://instagram.com/…" value={s.social_instagram} onChange={(e) => set("social_instagram", e.target.value)} /></div>
            <div className="ad-f"><label htmlFor="syt">YouTube link</label><input id="syt" className="inp" type="url" placeholder="https://youtube.com/…" value={s.social_youtube} onChange={(e) => set("social_youtube", e.target.value)} /></div>
          </div>
          <small className="ad-muted">Leave empty until the pages exist — the icons stay but are not clickable.</small>
        </div>
        {msg && <p className={msg.ok ? "msg-ok" : "msg-err"} role="status">{msg.text}</p>}
        <div><button className="ad-btn" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button></div>
      </form>
    </>
  );
}
