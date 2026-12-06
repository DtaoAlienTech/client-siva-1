import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/server-api";
import AccountView from "@/components/AccountView";

export const metadata: Metadata = { title: "My Account", robots: { index: false, follow: false } };

export default async function AccountPage() {
  // accounts are only needed for ordering; in browse-only mode (no emails) send visitors to the shop
  if (!(await getSettings()).ordering_enabled) redirect("/products");
  return (
    <section className="section" style={{ paddingTop: "3rem" }}>
      <div className="container">
        <div className="rv" style={{ marginBottom: "2rem" }}>
          <p className="s-eye">My Account</p>
          <h1 className="s-title">Your Account</h1>
        </div>
        <AccountView />
      </div>
    </section>
  );
}
