import type { Metadata } from "next";
import AccountView from "@/components/AccountView";

export const metadata: Metadata = { title: "My Account", robots: { index: false, follow: false } };

export default function AccountPage() {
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
