import Link from "next/link";
import SiteShell from "@/components/SiteShell";

export default function NotFound() {
  return (
    <SiteShell>
    <section className="section" style={{ paddingTop: "6rem", minHeight: "50vh" }}>
      <div className="container" style={{ maxWidth: 700, textAlign: "center" }}>
        <p className="s-eye">404</p>
        <h1 className="s-title">This page could not be found</h1>
        <p className="s-sub">The page you are looking for may have moved.</p>
        <Link href="/products" className="btn-d">Shop the collection</Link>
      </div>
    </section>
    </SiteShell>
  );
}
