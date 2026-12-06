"use client";

import { useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/AdminShell";
import { adminApi, fmtDateTime, json } from "@/lib/admin-api";
import type { AdminMessage } from "@/lib/admin-types";

export default function MessagesPage() {
  const { refreshStats } = useAdmin();
  const [items, setItems] = useState<AdminMessage[] | null>(null);
  useEffect(() => { adminApi<AdminMessage[]>("/messages").then(setItems).catch(() => {}); }, []);

  const toggle = async (m: AdminMessage) => {
    await adminApi(`/messages/${m.id}`, json("PATCH", { is_read: !m.is_read }));
    setItems((l) => l && l.map((x) => (x.id === m.id ? { ...x, is_read: !m.is_read } : x))); refreshStats();
  };
  const remove = async (m: AdminMessage) => {
    if (!window.confirm("Delete this message?")) return;
    await adminApi(`/messages/${m.id}`, { method: "DELETE" });
    setItems((l) => l && l.filter((x) => x.id !== m.id)); refreshStats();
  };

  return (
    <>
      <div className="ad-top"><div><h1 className="ad-h1">Messages</h1><p className="ad-sub">From the Contact page</p></div></div>
      {items?.length === 0 && <p className="ad-empty">No messages yet.</p>}
      {items?.map((m) => (
        <article key={m.id} className={`ad-msg${m.is_read ? "" : " unread"}`}>
          <header>
            <span><b>{m.name}</b> · <a className="lk" href={`mailto:${m.email}`}>{m.email}</a>{m.phone && <> · <a className="lk" href={`tel:${m.phone}`}>{m.phone}</a></>}</span>
            <span className="ad-muted">{fmtDateTime(m.created_at)}</span>
          </header>
          {m.subject && <p><b>{m.subject}</b></p>}
          <p>{m.message}</p>
          <footer>
            <a className="ad-btn sm" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + (m.subject || "Your enquiry"))}`}>Reply</a>
            <button className="ad-btn alt sm" onClick={() => toggle(m)}>{m.is_read ? "Mark unread" : "Mark read"}</button>
            <button className="ad-btn danger sm" onClick={() => remove(m)}>Delete</button>
          </footer>
        </article>
      ))}
    </>
  );
}
