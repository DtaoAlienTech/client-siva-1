import "server-only";
import { cookies, headers } from "next/headers";
import type { Category, Order, Product, StoreSettings } from "./types";

const API = process.env.INTERNAL_API_URL ?? "http://localhost:8000";

async function get<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API}/api${path}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  ordering_enabled: false,
  free_shipping_threshold: 499,
  shipping_fee: 49,
  announcement: ["Pure • Divine • Natural", "Pure devotion, delivered.", "Free shipping on orders ₹499+"],
  contact_email: "hello@karpuram.in",
  contact_whatsapp: "",
  contact_phone: "7702876627, 9493156627",
  proprietor: "Molathati Sravan",
  social_facebook: "",
  social_instagram: "",
  social_youtube: "",
  address: "22-8-176/3C, Upadyaya Nagar, Near Manasa Sarovar, Opposite Mobile Tower, Tirupati – 517501",
};

export async function getSettings(): Promise<StoreSettings> {
  try {
    return (await get<StoreSettings>("/store/settings")) ?? DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function getCategories(): Promise<Category[]> {
  return (await get<Category[]>("/categories")) ?? [];
}

export async function getProducts(params: { category?: string; q?: string; sort?: string } = {}): Promise<Product[]> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const query = qs.toString();
  return (await get<Product[]>(`/products${query ? `?${query}` : ""}`)) ?? [];
}

export async function getProduct(slug: string): Promise<Product | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  return get<Product>(`/products/${slug}`);
}

export type OrderResult = { order: Order } | { error: "login" | "notfound" };

/** Fetches an order as the logged-in customer by forwarding their session cookie. */
export async function getOrder(orderNumber: string): Promise<OrderResult> {
  if (!/^SGK-\d+$/.test(orderNumber)) return { error: "notfound" };
  const session = (await cookies()).get("sg_session")?.value;
  if (!session) return { error: "login" };
  const res = await fetch(`${API}/api/orders/${orderNumber}`, {
    cache: "no-store",
    // pass the visitor's IP on, so rate limits count per visitor (not per frontend container)
    headers: { Cookie: `sg_session=${session}`, "X-Forwarded-For": (await headers()).get("x-real-ip") ?? "" },
  });
  if (res.status === 401) return { error: "login" };
  if (res.status === 404) return { error: "notfound" };
  if (!res.ok) throw new Error(`API order failed: ${res.status}`);
  return { order: (await res.json()) as Order };
}
