import ProductCard from "./ProductCard";
import type { Product } from "@/lib/types";

export default function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="prod-grid">
      {products.map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}
    </div>
  );
}
