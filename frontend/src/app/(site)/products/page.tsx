import type { Metadata } from "next";
import Link from "next/link";
import ProductGrid from "@/components/ProductGrid";
import { getCategories, getProducts } from "@/lib/server-api";

type SP = Promise<{ category?: string; q?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { category, q } = await searchParams;
  const cats = await getCategories();
  const cat = cats.find((c) => c.slug === category);
  return {
    title: cat ? `${cat.name.replace(/^\w/, (c) => c.toUpperCase())} — Shop` : "Shop All",
    description: cat?.description || "Handcrafted pure camphor — choose your size, choose your form.",
    alternates: { canonical: cat ? `/products?category=${cat.slug}` : "/products" },
    robots: q ? { index: false, follow: true } : undefined,   // don't index search result pages
  };
}

export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const { category, q } = await searchParams;
  const cleanQ = q?.trim().slice(0, 60) || undefined;
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts({ category, q: cleanQ }),
  ]);
  const active = categories.find((c) => c.slug === category)?.slug;

  return (
    <>
      <section className="section">
        <div className="container">
          <div className="rv ph-3">
            <p className="s-eye">Shop all</p>
            <h1 className="s-title">Our Pure Collection</h1>
            <p className="s-sub">Handcrafted camphor — choose your size, choose your form.</p>
          </div>
          <nav className="ftabs" aria-label="Filter by category">
            <Link prefetch href="/products" className={`opt${!active && !cleanQ ? " on" : ""}`}>All</Link>
            {categories.map((c) => (
              <Link prefetch key={c.slug} href={`/products?category=${c.slug}`} className={`opt${active === c.slug ? " on" : ""}`}>
                {c.name.replace(/^\w/, (ch) => ch.toUpperCase())}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          {cleanQ && (
            <p className="s-sub" style={{ textAlign: "center", marginBottom: "2rem" }}>
              {products.length} result{products.length === 1 ? "" : "s"} for “{cleanQ}”
            </p>
          )}
          {products.length ? (
            <ProductGrid products={products} />
          ) : (
            <div className="empty">
              <p>No products found{cleanQ ? ` for “${cleanQ}”` : ""}.</p>
              <Link prefetch href="/products" className="btn-d">View all products</Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
