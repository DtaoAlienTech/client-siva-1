import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Why Camphor?",
  description: "The sacred power of pure camphor — purifies the air, aids meditation, essential for puja and aarti, and 100% natural.",
  alternates: { canonical: "/why-camphor" },
};

const BENEFITS = [
  ["🕯️", "Purifies the Air", "Camphor naturally clears negative energy and purifies the atmosphere of your home or temple."],
  ["🧘", "Aids Meditation", "The deep, calming fragrance helps focus the mind and deepen your spiritual practice."],
  ["🏛️", "Puja Essential", "Ideal for all Hindu religious rituals, aarti, and daily worship — a sacred offering."],
  ["🌿", "Natural Protection", "Acts as a natural mosquito repellent — keeps insects away without any chemicals."],
  ["✨", "Long Lasting", "Premium fragrance that fills your home for hours — a little goes a long way."],
  ["💧", "100% Natural", "Made from pure natural ingredients — no synthetic additives or artificial fragrances."],
];

export default function WhyCamphorPage() {
  return (
    <section className="section" style={{ paddingTop: "6rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="rv ph">
          <p className="s-eye">Why Camphor?</p>
          <h1 className="s-title">The Sacred Power of Pure Camphor</h1>
          <p className="s-sub">Ancient wisdom for modern sacred living</p>
        </div>
        <div className="rv ben-grid">
          {BENEFITS.map(([icon, title, text]) => (
            <div key={title} className="cat-card ben">
              <span aria-hidden="true">{icon}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
