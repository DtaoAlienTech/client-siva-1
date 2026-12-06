"use client";

import Link from "next/link";
import AddToCartButton from "./AddToCartButton";
import StockBadge from "./StockBadge";
import { useStoreMode } from "./StoreMode";
import ProductImage from "./ProductImage";
import { inr, productTitle, stars, variantLine } from "@/lib/format";
import type { Product } from "@/lib/types";

const DELAYS = ["d1", "d2", "d3"];

// products-grid.html card
export default function ProductCard({ p, index }: { p: Product; index: number }) {
  const { ordering } = useStoreMode();
  return (
    <Link prefetch href={`/products/${p.slug}`} className={`pc${p.is_featured ? " featured" : ""} fade ${DELAYS[index % 3]}`}>
      <div className="pc-tag">{p.tag || " "}</div>
      <div className="pc-img"><ProductImage src={p.image} alt={productTitle(p.name, p.weight_grams)} /></div>
      <div className="pc-info">
        <div className="pc-stars" aria-label={`Rated ${p.rating} out of 5`}>{stars(p.rating)}</div>
        <h3 className="pc-name">{p.name}</h3>
        <div className="pc-var">{variantLine(p.weight_grams, p.variant_label)}</div>
        <div className="pc-buy">
          <span className="pc-price">{inr(p.price)}</span>
          {p.original_price && p.original_price > p.price && <span className="pc-orig">{inr(p.original_price)}</span>}
          {ordering ? <AddToCartButton productId={p.id} inStock={p.in_stock} /> : <StockBadge p={p} />}
        </div>
      </div>
    </Link>
  );
}
