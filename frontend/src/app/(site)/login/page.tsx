import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = { title: "Login", robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <section className="section" style={{ paddingTop: "5rem", minHeight: "60vh" }}>
      <div className="container" style={{ maxWidth: 460 }}>
        <div className="rv ph-3">
          <p className="s-eye">Welcome</p>
          <h1 className="s-title">Login to continue</h1>
          <p className="s-sub" style={{ marginBottom: 0 }}>Create an account or login to place and track your orders.</p>
        </div>
        <div className="rv"><Suspense><LoginForm /></Suspense></div>
      </div>
    </section>
  );
}
