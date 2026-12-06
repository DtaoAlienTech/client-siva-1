import Link from "next/link";
import { parsePhones } from "@/lib/phone";
import type { StoreSettings } from "@/lib/types";
import { withBase } from "@/lib/base";

export default function Footer({ settings }: { settings: StoreSettings }) {
  const wa = settings.contact_whatsapp.replace(/\D/g, "");
  const phones = parsePhones(settings.contact_phone);
  return (
    <footer id="contact">
      <div className="ft-g">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={withBase("/images/logo.png")} alt="Shiva Ganesh Karpuram — Pure Divine Natural" className="ft-logo-img" width={170} height={160} />
          <p className="ft-desc">Pure · Divine · Natural<br />Handcrafted camphor for your most sacred moments.</p>
          <div className="ft-soc">
            {([["Facebook", "f", settings.social_facebook], ["Instagram", "in", settings.social_instagram], ["YouTube", "▶", settings.social_youtube]] as const).map(([label, icon, url]) =>
              url ? <a key={label} href={url} className="soc" aria-label={label} target="_blank" rel="noopener noreferrer">{icon}</a>
                  : <span key={label} className="soc" aria-hidden="true">{icon}</span>)}
          </div>
        </div>
        <div className="ft-col"><h4>Quick Links</h4><ul className="ft-lks">
          <li><Link href="/">Home</Link></li>
          <li><Link href="/products">Shop all</Link></li>
          <li><Link href="/about">Our story</Link></li>
          <li><Link href="/why-camphor">Why camphor?</Link></li>
        </ul></div>
        <div className="ft-col"><h4>Policies</h4><ul className="ft-lks">
          <li><Link href="/policies/shipping">Shipping &amp; Delivery</Link></li>
          <li><Link href="/policies/returns">Return &amp; Refund</Link></li>
          <li><Link href="/policies/privacy">Privacy Policy</Link></li>
          <li><Link href="/policies/terms">Terms &amp; Conditions</Link></li>
        </ul></div>
        <div className="ft-col"><h4>Contact</h4><ul className="ft-lks">
          {phones.map((p) => <li key={p.tel}><a href={`tel:${p.tel}`}>Call: {p.label}</a></li>)}
          {wa && <li><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener">WhatsApp: {settings.contact_whatsapp}</a></li>}
          <li><a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></li>
          <li><Link href="/contact">Bulk Orders</Link></li>
          {settings.address && <li className="ft-addr">{settings.address}</li>}
        </ul></div>
      </div>
      <div className="ft-bot">
        <p>© {new Date().getFullYear()} Shiva Ganesh Karpuram{settings.proprietor ? ` · Proprietor: ${settings.proprietor}` : ""}. Built by <a href="https://dtaoofficial.com" style={{ color: "var(--au)" }}>DTAO</a></p>
        <div className="ft-bl"><Link href="/policies/privacy">Privacy</Link><Link href="/policies/terms">Terms</Link></div>
      </div>
    </footer>
  );
}
