import Image from "next/image";
import { withBase } from "@/lib/base";

/**
 * Product/jar image. Local /images are optimized by Next (WebP/AVIF + srcset);
 * admin uploads (/uploads, served by nginx) are passed through as-is.
 * cssSized: let the surrounding CSS set the box (cart/checkout thumbnails).
 * Otherwise width/height:auto keeps the prototype CSS (max-height/max-width/object-fit) in control.
 */
export default function ProductImage({
  src, alt, sizes = "(max-width:600px) 90vw, (max-width:900px) 45vw, 400px", priority = false, cssSized = false,
}: { src: string; alt: string; sizes?: string; priority?: boolean; cssSized?: boolean }) {
  if (!src) return null;
  return (
    <Image
      src={withBase(src)}
      alt={alt}
      width={340}
      height={460}
      sizes={sizes}
      priority={priority}
      unoptimized={!src.startsWith("/images/")}
      style={cssSized ? undefined : { width: "auto", height: "auto" }}
    />
  );
}
