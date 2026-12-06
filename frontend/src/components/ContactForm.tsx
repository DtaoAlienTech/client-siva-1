"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/client-api";

export default function ContactForm() {
  const [state, setState] = useState<"idle" | "busy" | "ok">("idle");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setState("busy"); setError(""); setFields({});
    try {
      await api("/contact", { method: "POST", body: JSON.stringify(data) });
      setState("ok");
      form.reset();
    } catch (ex) {
      setState("idle");
      if (ex instanceof ApiError) { setError(ex.message); setFields(ex.fields); }
      else setError("Could not send your message. Please try again.");
    }
  };

  return (
    <form className="cat-card form-card" onSubmit={onSubmit} noValidate={false}>
      {state === "ok" && <p className="msg-ok" role="status">Thanks! We will get back to you soon.</p>}
      {error && <p className="msg-err" role="alert">{error}</p>}
      <div className="fld">
        <label htmlFor="c-name">Your Name</label>
        <input id="c-name" name="name" type="text" required minLength={2} maxLength={80} autoComplete="name" className={`inp${fields.name ? " bad" : ""}`} />
        {fields.name && <p className="f-err">{fields.name}</p>}
      </div>
      <div className="fld">
        <label htmlFor="c-email">Email Address</label>
        <input id="c-email" name="email" type="email" required maxLength={254} autoComplete="email" className={`inp${fields.email ? " bad" : ""}`} />
        {fields.email && <p className="f-err">{fields.email}</p>}
      </div>
      <div className="fld">
        <label htmlFor="c-msg">Message</label>
        <textarea id="c-msg" name="message" required minLength={5} maxLength={2000} rows={4} className={`inp${fields.message ? " bad" : ""}`} />
        {fields.message && <p className="f-err">{fields.message}</p>}
      </div>
      <button type="submit" className="btn-d" style={{ marginTop: ".5rem", justifyContent: "center" }} disabled={state === "busy"}>
        {state === "busy" ? "Sending…" : "Send Message"}
      </button>
    </form>
  );
}
