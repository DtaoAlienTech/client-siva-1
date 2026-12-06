"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import type { Cart } from "@/lib/types";

const EMPTY: Cart = {
  items: [], count: 0, subtotal: 0, shipping_fee: 0, total: 0,
  free_shipping_threshold: 499, amount_to_free_shipping: 499,
};

type CartCtx = {
  cart: Cart;
  ready: boolean;
  add: (productId: string, quantity?: number) => Promise<void>;
  setQty: (productId: string, quantity: number) => Promise<void>;
  remove: (productId: string) => Promise<void>;
  refresh: () => Promise<void>;
};

const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart>(EMPTY);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setCart(await api<Cart>("/cart"));
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const add = useCallback(async (productId: string, quantity = 1) => {
    setCart(await api<Cart>("/cart/items", {
      method: "POST", body: JSON.stringify({ product_id: productId, quantity }),
    }));
  }, []);

  const setQty = useCallback(async (productId: string, quantity: number) => {
    setCart(await api<Cart>(`/cart/items/${productId}`, {
      method: "PATCH", body: JSON.stringify({ quantity }),
    }));
  }, []);

  const remove = useCallback(async (productId: string) => {
    setCart(await api<Cart>(`/cart/items/${productId}`, { method: "DELETE" }));
  }, []);

  return <Ctx.Provider value={{ cart, ready, add, setQty, remove, refresh }}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
