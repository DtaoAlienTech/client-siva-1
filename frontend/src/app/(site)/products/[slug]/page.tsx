import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BuyBox from "@/components/BuyBox";
import ProductImage from "@/components/ProductImage";
import { inr, productTitle, stars, weightLabel } from "@/lib/format";
import { getProduct, getSettings } from "@/lib/server-api";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: "Product not found" };
  const title = p.meta_title || productTitle(p.name, p.weight_grams);
  const description = p.meta_description || p.short_description;
  return {
    title,
    description,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title, description, images: p.image ? [{ url: p.image }] : [] },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [p, settings] = await Promise.all([getProduct(slug), getSettings()]);
  if (!p) notFound();

  const title = productTitle(p.name, p.weight_grams);
  const weights = (p.variants ?? []).map((v) => weightLabel(v.weight_grams).replace(" ", "")).join(" · ");

  return (
    <>
      <section className="section" style={{ paddingTop: "3rem" }}>
        <div className="container">
          <div className="rv pd-grid">
            <div className="pd-img">
              <ProductImage src={p.image} alt={title} priority sizes="(max-width:900px) 90vw, 45vw" />
            </div>

            <div className="pd-info">
              {p.tag && <p className="s-eye">{p.tag}</p>}
              <h1 className="pd-title">{p.name.replace(/\b\w/g, (c) => c.toUpperCase())}</h1>
              <div className="pd-stars">
                {stars(p.rating)}
                {p.review_count > 0 && <span>({p.review_count} reviews)</span>}
              </div>

              <p className="pd-desc">{p.short_description}</p>

              <div className="pd-price">
                <span className="pd-now">{inr(p.price)}</span>
                {p.original_price && p.original_price > p.price && <span className="pd-was">{inr(p.original_price)}</span>}
                {p.discount_percent > 0 && <span className="pd-save">SAVE {p.discount_percent}%</span>}
              </div>

              {p.variants && p.variants.length > 1 && (
                <div>
                  <p className="pd-label">SIZE</p>
                  <div className="opts">
                    {p.variants.map((v) => (
                      <Link prefetch key={v.slug} href={`/products/${v.slug}`} scroll={false}
                            className={`opt${v.current ? " on" : ""}${v.in_stock ? "" : " off"}`}
                            aria-current={v.current ? "true" : undefined}>
                        {weightLabel(v.weight_grams).replace(" ", "")} · {inr(v.price)}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <BuyBox p={p} />

              <div className="pd-badges">
                {settings.ordering_enabled && <div><span>🚚</span> Free shipping {inr(settings.free_shipping_threshold)}+</div>}
                {settings.ordering_enabled && <div><span>🔒</span> Secure checkout</div>}
                <div><span>🌿</span> 100% pure</div>
                <div><span>✨</span> Premium quality</div>
                {settings.ordering_enabled && <div><span>↩️</span> Easy returns</div>}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ background: "var(--card)", paddingTop: "4rem", paddingBottom: "4rem" }}>
        <div className="container" style={{ maxWidth: 800 }}>
          <div className="rv ph-2">
            <p className="s-eye">Product Details</p>
            <h2 className="s-title">What makes it special</h2>
          </div>
          <div className="rv pd-details">
            {p.description && <p>{p.description}</p>}
            {p.details.ingredients && <p><strong>Ingredients:</strong> {p.details.ingredients}</p>}
            <p><strong>Weight:</strong> {weights || weightLabel(p.weight_grams).replace(" ", "")}{p.variants && p.variants.length > 1 ? " options available" : ""}</p>
            {p.details.shelf_life && <p><strong>Shelf life:</strong> {p.details.shelf_life}</p>}
            {p.details.usage && <p><strong>Use:</strong> {p.details.usage}</p>}
          </div>
        </div>
      </section>
    </>
  );
}
