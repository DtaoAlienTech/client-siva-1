// Static home-page sections: hero.html, trust.html, promise.html, categories.html
import Image from "next/image";
import Link from "next/link";
import ProductImage from "./ProductImage";
import { ArrowRight, ArrowUpRight } from "./Logo";
import { inr } from "@/lib/format";
import type { Category } from "@/lib/types";
import { withBase } from "@/lib/base";

export function Hero({ fromPrice }: { fromPrice: number }) {
  return (
    <section className="hero">
      <div className="hero-in">
        <div className="hero-l">
          <p className="h-eye">Pure • Divine • Natural</p>
          <h1 className="h-title">A little flame.<br />A deeper<br />connection.</h1>
          <p className="h-desc">Bring purity to your space and meaning to every ritual. Discover camphor, in its most beautiful form.</p>
          <div className="h-btns">
            <Link prefetch href="/products" className="btn-d">Shop the collection <ArrowRight /></Link>
            <Link prefetch href="/about" className="btn-lk">Explore our story ↗</Link>
          </div>
          {fromPrice > 0 && (
            <div className="h-pr">
              <span className="h-prl">Everyday purity, from</span>
              <span className="h-pra">{inr(fromPrice)}</span>
            </div>
          )}
        </div>
        <div className="hero-r">
          {/* served as-is: re-encoding shifts the cream background tone vs the page */}
          <Image className="main-jars" src={withBase("/images/hero.jpg")} width={900} height={700} priority unoptimized
                 sizes="(max-width:900px) 100vw, 56vw"
                 alt="Shiva Ganesh Karpuram — Pure Camphor, Camphor Tablets & Flakes" />
        </div>
      </div>
    </section>
  );
}

export function Trust() {
  return (
    <div className="trust">
      <div className="trust-row">
        <div className="ti"><span className="ti-ic">🌿</span><div><strong>100% pure</strong><span>Nothing added. Ever.</span></div></div>
        <div className="ti"><span className="ti-ic">🚚</span><div><strong>Pan-India delivery</strong><span>To your doorstep</span></div></div>
        <div className="ti"><span className="ti-ic">🔒</span><div><strong>Secure payments</strong><span>Shop with confidence</span></div></div>
        <div className="ti"><span className="ti-ic">🤝</span><div><strong>Here for you</strong><span>Personal, caring support</span></div></div>
      </div>
    </div>
  );
}

export function PromiseBand() {
  return (
    <div className="promise" id="story">
      <div className="promise-in">
        <p className="p-eye">The Shiva Ganesh Promise</p>
        <h2 className="p-title">Rooted in nature. Made for devotion.</h2>
        <p className="p-sub">Simple ingredients. Thoughtful care. A purer everyday.</p>
      </div>
    </div>
  );
}

export function Categories({ categories }: { categories: Category[] }) {
  return (
    <section className="section" id="shop">
      <div className="container">
        <p className="s-eye fade show">Find your everyday sacred</p>
        <h2 className="s-title fade show">Purity, in every form.</h2>
        <p className="s-sub fade show">For the rituals you cherish. For the spaces you love.</p>
        <div className="cat-grid">
          {categories.map((c, i) => (
            // prototype shows the middle card pre-selected (gold border)
            <Link prefetch key={c.slug} href={`/products?category=${c.slug}`}
                  className={`cat-card${i === 1 ? " sel" : ""} fade d${(i % 3) + 1}`}>
              <div className="cat-img"><ProductImage src={c.image} alt={c.name} /></div>
              <div className="cat-info">
                <h3 className="cat-name">{c.name}</h3>
                <div className="cat-desc">{c.description}</div>
                <div className="cat-lk"><span>Explore collection</span><ArrowUpRight /></div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
