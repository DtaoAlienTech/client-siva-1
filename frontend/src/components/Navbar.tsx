"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useCart } from "./CartProvider";
import { useStoreMode } from "./StoreMode";
import { withBase } from "@/lib/base";

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/products", label: "Shop all" },
  { href: "/about", label: "Our story" },
  { href: "/why-camphor", label: "Why camphor?" },
  { href: "/contact", label: "Contact" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/products") return pathname.startsWith("/products") || pathname === "/cart" || pathname === "/checkout";
  return pathname.startsWith(href);
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { cart } = useCart();
  const { ordering } = useStoreMode();
  const { user } = useAuth();
  const firstName = user ? (user.name.trim().split(/\s+/)[0] || user.email?.split("@")[0] || "Account") : "";
  const navRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // nav shadow on scroll (main.js)
  useEffect(() => {
    const onScroll = () => {
      if (navRef.current) navRef.current.style.boxShadow = window.scrollY > 50 ? "0 2px 20px rgba(0,0,0,.08)" : "";
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); setSearchOpen(false); }, [pathname]);
  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    router.push(term ? `/products?q=${encodeURIComponent(term)}` : "/products");
    setSearchOpen(false);
  };

  return (
    <nav className="nav" id="nav" ref={navRef} aria-label="Main">
      <div className="nav-in">
        <Link prefetch href="/" className="logo" aria-label="Shiva Ganesh Karpuram — home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={withBase("/images/logo-mark.png")} alt="" className="logo-mk" width={44} height={44} />
          <div className="logo-tx"><span className="logo-n">SHIVA GANESH</span><span className="logo-s">KARPURAM</span></div>
        </Link>
        <ul className="nav-lks">
          {NAV_LINKS.map((l) => (
            <li key={l.href}><Link prefetch href={l.href} className={isActive(pathname, l.href) ? "active" : ""}>{l.label}</Link></li>
          ))}
        </ul>
        <div className="nav-ac">
          <button className="ic" aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
          </button>
          {ordering && (
          <Link prefetch href={user ? "/account" : "/login"} className={`ic${user ? " nav-user" : ""}`} aria-label={user ? `My account (${firstName})` : "Login"}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></svg>
            {user && <span className="nav-uname">{firstName}</span>}
          </Link>
          )}
          {ordering && (
          <Link prefetch href="/cart" className="ic" aria-label={`Cart, ${cart.count} items`}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
            <span className="cbadge">{cart.count > 99 ? "99" : cart.count}</span>
          </Link>
          )}
          <button className="ic nav-burger" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
            </svg>
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="srch">
          <form onSubmit={submitSearch} role="search">
            <input ref={searchRef} className="inp" type="search" placeholder="Search camphor, tablets, flakes…"
                   value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} aria-label="Search products" />
            <button className="btn-d" type="submit">Search</button>
          </form>
        </div>
      )}

      <div className={`mnav${menuOpen ? " open" : ""}`}>
        <ul>
          {NAV_LINKS.map((l) => (
            <li key={l.href}><Link prefetch href={l.href} className={isActive(pathname, l.href) ? "active" : ""}>{l.label}</Link></li>
          ))}
          {ordering && <li><Link prefetch href={user ? "/account" : "/login"} className={pathname === "/account" || pathname === "/login" ? "active" : ""}>{user ? `My account (${firstName})` : "Login / Sign up"}</Link></li>}
        </ul>
      </div>
    </nav>
  );
}
