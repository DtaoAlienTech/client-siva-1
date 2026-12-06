import Announcement from "@/components/Announcement";
import { AuthProvider } from "@/components/AuthProvider";
import { CartProvider } from "@/components/CartProvider";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import Reveal from "@/components/Reveal";
import { StoreModeProvider } from "@/components/StoreMode";
import { getSettings } from "@/lib/server-api";

/** Storefront chrome (announcement bar, navbar, footer). The admin panel does not use it. */
export default async function SiteShell({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <StoreModeProvider value={{ ordering: settings.ordering_enabled, whatsapp: settings.contact_whatsapp, phone: settings.contact_phone }}>
    <AuthProvider>
      <CartProvider>
        <Announcement items={settings.announcement} />
        <Navbar />
        <main>{children}</main>
        <Footer settings={settings} />
        <Reveal />
      </CartProvider>
    </AuthProvider>
    </StoreModeProvider>
  );
}
