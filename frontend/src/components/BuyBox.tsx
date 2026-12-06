"use client";

import { useState } from "react";
import AddToCartButton from "./AddToCartButton";
import EnquireButton from "./EnquireButton";
import { parsePhones } from "@/lib/phone";
import StockBadge from "./StockBadge";
import { useStoreMode } from "./StoreMode";
import type { Product } from "@/lib/types";

// Qty stepper + Add to Cart (product-detail.html)
export default function BuyBox({ p }: { p: Product }) {
  const [qty, setQty] = useState(1);
  const { ordering, phone } = useStoreMode();
  const call = parsePhones(phone)[0];
  if (!ordering) {
    return (
      <div className="qty-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: ".9rem" }}>
        <StockBadge p={p} className="big" />
        <div style={{ display: "flex", gap: ".8rem", flexWrap: "wrap" }}>
          <EnquireButton productName={p.name} />
          {call && <a className="btn-d call-btn" href={`tel:${call.tel}`}>Call {call.label}</a>}
        </div>
      </div>
    );
  }
  return (
    <div className="qty-row">
      <div className="qty">
        <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
        <span aria-live="polite">{qty}</span>
        <button type="button" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(50, q + 1))}>+</button>
      </div>
      <AddToCartButton productId={p.id} quantity={qty} inStock={p.in_stock}
                       className="btn-d" label="Add to Cart" style={{ flex: 1, justifyContent: "center" }} />
    </div>
  );
}
