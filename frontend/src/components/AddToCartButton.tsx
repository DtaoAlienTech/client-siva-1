"use client";

import { useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { ApiError } from "@/lib/client-api";

/** Same feedback as the prototype: "✓ Added!" on #2a6e43 for 1.8s. */
export default function AddToCartButton({
  productId, quantity = 1, inStock = true, className = "pc-btn", label = "Add to cart", style,
}: {
  productId: string; quantity?: number; inStock?: boolean; className?: string; label?: string;
  style?: React.CSSProperties;
}) {
  const { add } = useCart();
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");
  const [err, setErr] = useState("");
  const timer = useRef<number | undefined>(undefined);

  const flash = (s: "ok" | "err") => {
    setState(s);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };

  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();          // cards are links — don't navigate
    e.stopPropagation();
    if (state === "busy") return;
    setState("busy");
    try {
      await add(productId, quantity);
      flash("ok");
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Could not add to cart");
      flash("err");
    }
  };

  if (!inStock) {
    return <button className={className} style={style} disabled>Out of stock</button>;
  }

  const text = state === "ok" ? "✓ Added!" : state === "err" ? err : state === "busy" ? "Adding…" : label;
  const bg = state === "ok" ? "#2a6e43" : state === "err" ? "var(--mn)" : undefined;

  return (
    <button type="button" className={className} onClick={onClick} aria-live="polite"
            style={{ ...style, ...(bg ? { background: bg } : {}) }}>
      {text}
    </button>
  );
}
