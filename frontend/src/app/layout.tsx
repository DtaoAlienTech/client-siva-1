import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import { PublicConfigProvider } from "@/components/PublicConfig";
import "./globals.css";

// Same families & weights as the prototype's Google Fonts link, self-hosted by Next.
const serif = Cormorant_Garamond({
  subsets: ["latin"], weight: ["600", "700"], style: ["normal", "italic"],
  variable: "--font-serif", display: "swap",
});
const sans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans", display: "swap" });

// Pages read live data (prices, stock, settings) from the API; Redis keeps this fast.
export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Shiva Ganesh Karpuram — Pure · Divine · Natural", template: "%s — Shiva Ganesh Karpuram" },
  description: "Shiva Ganesh Karpuram — Pure, Divine, Natural camphor for your daily rituals.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#F5F0E6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <PublicConfigProvider value={{ googleClientId: process.env.GOOGLE_CLIENT_ID ?? "", mapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? "" }}>
          {children}
        </PublicConfigProvider>
      </body>
    </html>
  );
}
