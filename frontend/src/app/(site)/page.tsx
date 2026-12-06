import ProductGrid from "@/components/ProductGrid";
import { Categories, Hero, PromiseBand, Trust } from "@/components/Sections";
import { getCategories, getProducts } from "@/lib/server-api";

export default async function HomePage() {
  const [categories, products] = await Promise.all([getCategories(), getProducts()]);
  const fromPrice = products.length ? Math.min(...products.map((p) => p.price)) : 0;

  return (
    <>
      <Hero fromPrice={fromPrice} />
      <Trust />
      <Categories categories={categories} />
      <PromiseBand />
      <section className="section">
        <div className="container">
          <ProductGrid products={products} />
        </div>
      </section>
    </>
  );
}
