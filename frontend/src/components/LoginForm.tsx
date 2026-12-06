"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { safeNext, useAuth } from "./AuthProvider";
import { api, ApiError } from "@/lib/client-api";
import type { User } from "@/lib/types";

type Mode = "login" | "signup" | "verify" | "done";
type CodeResp = { resend_in: number; dev_otp?: string };

export default function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { user, ready, setUser } = useAuth();

  const [mode, setMode] = useState<Mode>("login");
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fe, setFe] = useState<Record<string, string>>({});
  const verified = useRef(false);   // lets the "Verification done" screen show before we redirect
  const otpRef = useRef<HTMLInputElement>(null);

  // already logged in → go where they were headed (but not while showing "Verification done")
  useEffect(() => { if (ready && user && !verified.current) router.replace(next); }, [ready, user, next, router]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  useEffect(() => { if (mode === "verify") otpRef.current?.focus(); }, [mode]);

  const fail = (ex: unknown, fallback: string) => {
    if (ex instanceof ApiError) { setError(ex.message); setFe(ex.fields); } else setError(fallback);
  };
  const clear = () => { setError(""); setFe({}); };
  const switchMode = (m: Mode) => { setMode(m); clear(); };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const login = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); clear();
    try {
      setUser(await api<User>("/auth/login", { method: "POST", body: JSON.stringify({ email: f.email, password: f.password }) }));
      router.replace(next);
    } catch (ex) { fail(ex, "Could not log in. Please try again."); setBusy(false); }
  };

  const signup = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); clear();
    try {
      const r = await api<CodeResp>("/auth/signup", { method: "POST", body: JSON.stringify(f) });
      setDevOtp(r.dev_otp ?? ""); setWait(r.resend_in); setOtp(""); setMode("verify");
    } catch (ex) { fail(ex, "Could not create your account. Please try again."); }
    finally { setBusy(false); }
  };

  const resend = async () => {
    setBusy(true); clear();
    try {
      const r = await api<CodeResp>("/auth/signup/resend", { method: "POST", body: JSON.stringify({ email: f.email }) });
      setDevOtp(r.dev_otp ?? ""); setWait(r.resend_in); setOtp("");
    } catch (ex) { fail(ex, "Could not resend the code."); }
    finally { setBusy(false); }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); clear();
    try {
      const u = await api<User>("/auth/signup/verify", { method: "POST", body: JSON.stringify({ email: f.email, otp }) });
      verified.current = true;
      setUser(u); setMode("done");
      setTimeout(() => router.replace(next), 1600);
    } catch (ex) { fail(ex, "Could not verify the code. Please try again."); setBusy(false); }
  };

  const password = (
    <div className="fld">
      <label htmlFor="l-pw">Password</label>
      <div className="pw-row">
        <input id="l-pw" className={`inp${fe.password ? " bad" : ""}`} type={showPw ? "text" : "password"} required
               autoComplete={mode === "login" ? "current-password" : "new-password"} maxLength={72}
               placeholder={mode === "login" ? "Your password" : "At least 8 characters, letters + a number"}
               value={f.password} onChange={set("password")} />
        <button type="button" className="lnk pw-show" onClick={() => setShowPw((v) => !v)}>{showPw ? "Hide" : "Show"}</button>
      </div>
      {fe.password && <p className="f-err">{fe.password}</p>}
    </div>
  );

  if (mode === "done") {
    return (
      <div className="cat-card form-card login-card done-card" role="status">
        <span className="done-tick" aria-hidden="true">✓</span>
        <h2 className="f-sec" style={{ margin: 0 }}>Verification done</h2>
        <p style={{ color: "var(--gr)", fontSize: ".92rem" }}>Welcome, {f.name.split(" ")[0]}! Taking you to your account…</p>
      </div>
    );
  }

  return (
    <div className="cat-card form-card login-card">
      {mode !== "verify" && (
        <div className="auth-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => switchMode("login")}>Login</button>
          <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => switchMode("signup")}>Create account</button>
        </div>
      )}

      {error && <p className="msg-err" role="alert">{error}</p>}

      {mode === "login" && (
        <form onSubmit={login} className="auth-form">
          <div className="fld">
            <label htmlFor="l-email">Email</label>
            <input id="l-email" className="inp" type="email" required autoComplete="email" maxLength={254} value={f.email} onChange={set("email")} />
          </div>
          {password}
          <button className="btn-d" type="submit" style={{ justifyContent: "center" }} disabled={busy}>{busy ? "Logging in…" : "Login"}</button>
        </form>
      )}

      {mode === "signup" && (
        <form onSubmit={signup} className="auth-form">
          <div className="fld">
            <label htmlFor="l-name">Full Name</label>
            <input id="l-name" className={`inp${fe.name ? " bad" : ""}`} required minLength={2} maxLength={80} autoComplete="name" value={f.name} onChange={set("name")} />
            {fe.name && <p className="f-err">{fe.name}</p>}
          </div>
          <div className="fld">
            <label htmlFor="l-email">Email</label>
            <input id="l-email" className={`inp${fe.email ? " bad" : ""}`} type="email" required autoComplete="email" maxLength={254} value={f.email} onChange={set("email")} />
            {fe.email && <p className="f-err">{fe.email}</p>}
          </div>
          {password}
          <button className="btn-d" type="submit" style={{ justifyContent: "center" }} disabled={busy}>{busy ? "Sending code…" : "Create account"}</button>
          <p className="auth-fine">We&apos;ll email you a 6-digit code to verify your address.</p>
        </form>
      )}

      {mode === "verify" && (
        <form onSubmit={verify} className="auth-form">
          <h2 className="f-sec" style={{ margin: 0 }}>Verify your email</h2>
          <p style={{ fontSize: ".9rem", color: "var(--gr)" }}>
            Enter the 6-digit code sent to <strong style={{ color: "var(--ch)" }}>{f.email}</strong>{" "}
            <button type="button" className="lnk" onClick={() => switchMode("signup")}>Change</button>
          </p>
          {devOtp && <p className="msg-ok">Development mode — email is not sent. Your code is <strong>{devOtp}</strong></p>}
          <div className="fld">
            <label htmlFor="l-otp">Verification code</label>
            <input id="l-otp" ref={otpRef} className="inp otp-inp" inputMode="numeric" autoComplete="one-time-code"
                   maxLength={6} placeholder="••••••" required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
          </div>
          <button className="btn-d" type="submit" style={{ justifyContent: "center" }} disabled={busy || otp.length !== 6}>{busy ? "Verifying…" : "Verify"}</button>
          <p className="auth-fine">
            {wait > 0 ? `Resend code in ${wait}s` : <button type="button" className="lnk" onClick={resend} disabled={busy}>Resend code</button>}
          </p>
        </form>
      )}

      {mode !== "verify" && (
        <>
          <div className="or-line"><span>or</span></div>
          <button type="button" className="g-soon" disabled aria-disabled="true">
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" /><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" /></svg>
            Continue with Google <span className="soon-pill">Coming soon</span>
          </button>
        </>
      )}
    </div>
  );
}
