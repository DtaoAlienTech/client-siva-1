/**
 * Sub-path the site is served under, e.g. "/shiva" for dtaoofficial.com/shiva ("" at a domain's root).
 * Set at build time (BASE_PATH in .env → NEXT_PUBLIC_BASE_PATH build arg).
 * Next adds it to <Link>, router.push and redirect() by itself; plain URLs (fetch, <img>, next/image src) need withBase().
 */
export const BASE = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

export const withBase = (p: string) =>
  p === "/" ? BASE || "/" : p.startsWith("/") && !p.startsWith("//") ? BASE + p : p;
