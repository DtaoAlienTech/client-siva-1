"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import type { AdminStats } from "@/lib/admin-types";
import { withBase } from "@/lib/base";

type Ctx = { admin: { email: string; name: string } | null; stats: AdminStats | null; refreshStats: () => void };
const AdminCtx = createContext<Ctx>({ admin: null, stats: null, refreshStats: () => {} });
export const useAdmin = () => useContext(AdminCtx);

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/stock", label: "Stock" },
  { href: "/admin/prices", label: "Price list" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/settings", label: "Settings" },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === "/admin/login";
  const [admin, setAdmin] = useState<Ctx["admin"]>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [slow, setSlow] = useState(false);

  const refreshStats = useCallback(() => {
    adminApi<AdminStats>("/stats").then(setStats).catch(() => {});
  }, []);

  useEffect(() => {
    if (isLogin) { setReady(true); return; }
    let live = true;
    adminApi<{ admin: Ctx["admin"] }>("/me").then((r) => {
      if (!live) return;
      if (!r.admin) { router.replace("/admin/login"); return; }
      setAdmin(r.admin); setReady(true); refreshStats();
    }).catch(() => router.replace("/admin/login"));
    return () => { live = false; };
  }, [isLogin, router, refreshStats, pathname]);

  useEffect(() => setOpen(false), [pathname]);
  // never leave an empty screen: after a while, say so and offer a reload
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, [ready]);

  if (isLogin) return <>{children}</>;
  if (!ready || !admin) return (
    <div className="ad-empty" role="status">
      {slow ? <>The admin panel is taking long to load. <button className="ad-btn" onClick={() => window.location.reload()}>Reload</button></>
            : "Loading admin panel…"}
    </div>
  );

  const logout = async () => {
    await adminApi("/logout", { method: "POST" }).catch(() => {});
    router.replace("/admin/login");
  };
  const badge = (href: string) =>
    href === "/admin/orders" ? stats?.needs_action : href === "/admin/messages" ? stats?.unread_messages : href === "/admin/stock" ? stats?.low_stock.length : 0;

  return (
    <AdminCtx.Provider value={{ admin, stats, refreshStats }}>
      <div className="ad">
        <aside className={`ad-side${open ? " open" : ""}`}>
          <Link prefetch href="/admin" className="ad-brand"><b>Shiva Ganesh</b><small>Admin panel</small></Link>
          <nav className="ad-nav" aria-label="Admin">
            {NAV.map((n) => {
              const on = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
              const b = badge(n.href);
              return (
                <Link prefetch key={n.href} href={n.href} className={on ? "on" : ""}>
                  {n.label}{b ? <span className="ad-pill">{b}</span> : null}
                </Link>
              );
            })}
          </nav>
          <div className="ad-side-foot">
            <span>{admin.email}</span>
            <a href={withBase("/")} target="_blank" rel="noopener noreferrer">View website ↗</a>
            <button type="button" onClick={logout}>Log out</button>
          </div>
        </aside>
        <main className="ad-main">
          <button type="button" className="ad-burger" onClick={() => setOpen((v) => !v)}>☰ Menu</button>
          {children}
        </main>
      </div>
    </AdminCtx.Provider>
  );
}
