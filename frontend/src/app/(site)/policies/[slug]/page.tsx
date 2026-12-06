import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

// Placeholder until the client supplies final policy text.
const POLICIES: Record<string, string> = {
  shipping: "Shipping & Delivery",
  returns: "Return & Refund",
  privacy: "Privacy Policy",
  terms: "Terms & Conditions",
};

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const title = POLICIES[(await params).slug];
  return title ? { title, robots: { index: false } } : {};
}

export default async function PolicyPage({ params }: { params: Params }) {
  const title = POLICIES[(await params).slug];
  if (!title) notFound();
  return (
    <section className="section" style={{ paddingTop: "6rem" }}>
      <div className="container" style={{ maxWidth: 800 }}>
        <div className="rv ph-3">
          <p className="s-eye">Policies</p>
          <h1 className="s-title">{title}</h1>
        </div>
        <div className="rv prose">
          <p>Our {title.toLowerCase()} will be published here shortly.</p>
          <p>In the meantime, if you have any questions please <Link href="/contact" style={{ color: "var(--g)", fontWeight: 600 }}>contact us</Link> — we&apos;re happy to help.</p>
        </div>
      </div>
    </section>
  );
}
