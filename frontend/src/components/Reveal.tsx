"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Port of the prototype's main.js scroll animation:
 * IntersectionObserver adds `.show` to `.fade` elements, with the same
 * 300ms "reveal everything" safety fallback. Also handles content that
 * appears later (client navigation, filters, cart).
 */
export default function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    const show = (el: Element) => el.classList.add("show");
    const io = "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => entries.forEach((e) => e.isIntersecting && show(e.target)),
          { threshold: 0, rootMargin: "50px" },
        )
      : null;

    const timers: number[] = [];
    const scan = () => {
      const els = document.querySelectorAll(".fade:not(.show)");
      if (!io) { els.forEach(show); return; }
      els.forEach((el) => io.observe(el));
      timers.push(window.setTimeout(() => els.forEach(show), 300));
    };

    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => { io?.disconnect(); mo.disconnect(); timers.forEach(clearTimeout); };
  }, [pathname]);

  return null;
}
