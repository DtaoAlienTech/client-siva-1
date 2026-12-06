const inrFmt = new Intl.NumberFormat("en-IN");

/** ₹1,234 */
export const inr = (n: number) => `₹${inrFmt.format(n)}`;

/** 100 → "100 g", 1000 → "1 kg", 1500 → "1.5 kg" */
export const weightLabel = (grams: number) =>
  grams >= 1000 ? `${+(grams / 1000).toFixed(2)} kg` : `${grams} g`;

/** "100 g · Original" (matches the prototype card label) */
export const variantLine = (grams: number, label: string) =>
  label ? `${weightLabel(grams)} · ${label}` : weightLabel(grams);

export const stars = (rating: number) => "★".repeat(Math.round(rating)) + "☆".repeat(5 - Math.round(rating));

export const productTitle = (name: string, grams: number) => {
  const n = name.replace(/\b\w/g, (c) => c.toUpperCase());
  return `${n} ${weightLabel(grams).replace(" ", "")}`;
};
