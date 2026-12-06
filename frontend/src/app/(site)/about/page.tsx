import type { Metadata } from "next";
import { PromiseBand } from "@/components/Sections";
import { parsePhones } from "@/lib/phone";
import { getSettings } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Our Story",
  description: "For generations, our family has crafted camphor the traditional way — pure, fragrant, and sacred. Pure. Divine. Natural.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const s = await getSettings();
  const phones = parsePhones(s.contact_phone);
  return (
    <>
      <section className="section" style={{ background: "var(--pg)", paddingTop: "6rem" }}>
        <div className="container" style={{ maxWidth: 800 }}>
          <div className="rv ph-3">
            <p className="s-eye">Our Story</p>
            <h1 className="s-title">Rooted in Devotion, Crafted with Purity</h1>
          </div>
          <div className="rv story">
            <p>At Shiva Ganesh Karpuram, we believe every ritual deserves purity. For generations, our family has crafted camphor the traditional way — pure, fragrant, and sacred.</p>
            <p>Each batch of our camphor is carefully sourced from the finest natural ingredients, processed with care, and packed with devotion. We don&apos;t just make camphor — we honor a tradition that connects you to the divine.</p>
            <p>From our workshop to your puja room, every jar carries the essence of our commitment: <strong>Pure. Divine. Natural.</strong></p>
          </div>
        </div>
      </section>

      <PromiseBand />

      <section className="section" style={{ background: "var(--pg)" }}>
        <div className="container" style={{ maxWidth: 800 }}>
          <div className="rv ph-3">
            <p className="s-eye">Karpuram Manufacturing Unit</p>
            <h2 className="s-title">Visit Our Unit</h2>
            <p className="s-sub">Pure camphor · Puja products · Wholesale &amp; retail</p>
          </div>
          <div className="rv ct-list">
            {s.proprietor && (
              <div className="cat-card ct-card">
                <span aria-hidden="true">🙏</span>
                <div><h3>Proprietor</h3><p>{s.proprietor}</p></div>
              </div>
            )}
            {s.address && (
              <div className="cat-card ct-card">
                <span aria-hidden="true">📍</span>
                <div><h3>Address</h3><p>{s.address}</p></div>
              </div>
            )}
            {phones.length > 0 && (
              <div className="cat-card ct-card">
                <span aria-hidden="true">📞</span>
                <div><h3>Call us</h3><p>{phones.map((ph, i) => <span key={ph.tel}>{i > 0 && " · "}<a href={`tel:${ph.tel}`}>{ph.label}</a></span>)}</p></div>
              </div>
            )}
          </div>
          <p className="rv about-quote">Feel the Purity… Feel the Blessings…</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="trust-row" style={{ maxWidth: 1000, margin: "0 auto" }}>
            <div className="ti ti-card"><span className="ti-ic">🌿</span><div><strong>100% Pure</strong><span>No additives, chemical free</span></div></div>
            <div className="ti ti-card"><span className="ti-ic">✨</span><div><strong>Divine Quality</strong><span>Crafted with devotion</span></div></div>
            <div className="ti ti-card"><span className="ti-ic">🚚</span><div><strong>Pan India Delivery</strong><span>Fast &amp; reliable shipping</span></div></div>
            <div className="ti ti-card"><span className="ti-ic">🔒</span><div><strong>Secure Payments</strong><span>Safe &amp; encrypted checkout</span></div></div>
          </div>
        </div>
      </section>
    </>
  );
}
