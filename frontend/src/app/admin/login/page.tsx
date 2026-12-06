"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi, json } from "@/lib/admin-api";
import { ApiError } from "@/lib/client-api";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await adminApi("/login", json("POST", { email, password }));
      router.replace("/admin");
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Could not log in.");
      setBusy(false);
    }
  };

  return (
    <div className="ad-login">
      <form onSubmit={submit}>
        <h1>Admin login</h1>
        <p className="ad-muted" style={{ textAlign: "center" }}>Shiva Ganesh Karpuram</p>
        <div className="ad-f"><label htmlFor="ae">Email</label>
          <input id="ae" className="inp" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="ad-f"><label htmlFor="ap">Password</label>
          <input id="ap" className="inp" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {err && <p className="msg-err" role="alert">{err}</p>}
        <button className="ad-btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
