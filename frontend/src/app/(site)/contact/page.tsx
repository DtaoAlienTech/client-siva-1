import type { Metadata } from "next";
import { parsePhones } from "@/lib/phone";
import ContactForm from "@/components/ContactForm";
import { getSettings } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Get in touch with Shiva Ganesh Karpuram — WhatsApp, email and bulk orders. We'd love to hear from you.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <section className="section" style={{ paddingTop: "6rem" }}>
      <div className="container" style={{ maxWidth: 1000 }}>
        <div className="rv ph">
          <p className="s-eye">Get in touch</p>
          <h1 className="s-title">Contact Us</h1>
          <p className="s-sub">We&apos;d love to hear from you</p>
        </div>

        <div className="rv two-col">
          <div className="ct-list">
            <div className="cat-card ct-card">
              <span aria-hidden="true">📱</span>
              <div><h3>Call us</h3><p>{parsePhones(s.contact_phone).map((ph, i) => <span key={ph.tel}>{i > 0 && " · "}<a href={`tel:${ph.tel}`}>{ph.label}</a></span>)}</p></div>
            </div>
            {s.contact_whatsapp && (
              <div className="cat-card ct-card">
                <span aria-hidden="true">💬</span>
                <div><h3>WhatsApp</h3><p>{s.contact_whatsapp}</p></div>
              </div>
            )}
            {s.address && (
              <div className="cat-card ct-card">
                <span aria-hidden="true">📍</span>
                <div><h3>Visit us</h3><p>{s.address}</p></div>
              </div>
            )}
            <div className="cat-card ct-card">
              <span aria-hidden="true">✉️</span>
              <div><h3>Email</h3><p><a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></p></div>
            </div>
            <div className="cat-card ct-card">
              <span aria-hidden="true">📦</span>
              <div><h3>Bulk Orders</h3><p><a href="mailto:bulk@karpuram.in">bulk@karpuram.in</a></p></div>
            </div>
          </div>
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
