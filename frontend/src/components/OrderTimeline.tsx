import { STEPS } from "@/lib/order-status";
import type { Order } from "@/lib/types";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

// Vertical status timeline + courier details
export default function OrderTimeline({ order }: { order: Order }) {
  const at: Partial<Record<string, string>> = {};
  for (const h of order.status_history) at[h.status] = h.at;

  if (order.status === "cancelled") {
    return <p className="msg-err">This order was cancelled{at.cancelled ? ` on ${fmt(at.cancelled)}` : ""}.</p>;
  }

  const current = Math.max(0, STEPS.findIndex((s) => s.status === order.status));
  const t = order.tracking;
  const expected = t.expected_delivery
    ? new Date(t.expected_delivery).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "long" }) : "";

  return (
    <div>
      {expected && order.status !== "delivered" && (
        <p className="eta">Expected delivery: <strong>{expected}</strong></p>
      )}
      <ol className="tl">
        {STEPS.map((s, i) => {
          const state = i < current || order.status === "delivered" ? "done" : i === current ? "now" : "todo";
          return (
            <li key={s.status} className={`tl-i ${state}`}>
              <span className="tl-dot" aria-hidden="true">{state === "done" ? "✓" : ""}</span>
              <div>
                <strong>{s.label}</strong>
                <small>{at[s.status] ? fmt(at[s.status]!) : state === "todo" ? "" : s.hint}</small>
              </div>
            </li>
          );
        })}
      </ol>
      {t.courier && (
        <div className="courier">
          <p>Courier</p>
          <strong>{t.courier}</strong>
          {t.tracking_number && <span> · Tracking no. <strong>{t.tracking_number}</strong></span>}
          {t.tracking_url && /^https?:\/\//.test(t.tracking_url) && (
            <> · <a href={t.tracking_url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--g)", fontWeight: 600 }}>Track on courier site ↗</a></>
          )}
        </div>
      )}
    </div>
  );
}
