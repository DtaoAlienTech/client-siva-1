"use client";

import Link from "next/link";
import { useStoreMode } from "./StoreMode";

/** Browse-only mode: WhatsApp chat about this product when a number is set, otherwise the contact page. */
export default function EnquireButton({ productName, className = "btn-d", style }: { productName: string; className?: string; style?: React.CSSProperties }) {
  const { whatsapp } = useStoreMode();
  const digits = whatsapp.replace(/\D/g, "");
  if (digits.length >= 10) {
    const text = encodeURIComponent(`Hello, I would like to know more about ${productName}.`);
    return <a className={className} style={style} href={`https://wa.me/${digits}?text=${text}`} target="_blank" rel="noopener noreferrer">Enquire on WhatsApp</a>;
  }
  return <Link className={className} style={style} href="/contact">Enquire about this product</Link>;
}
