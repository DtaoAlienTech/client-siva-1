"use client";

import { useEffect, useRef, useState } from "react";
import { usePublicConfig } from "@/components/PublicConfig";
import { getMapProvider, type MapController } from "@/lib/maps";

/** Read-only map showing where the customer dropped their pin (pin fixed at the centre). */
export default function LocationView({ lat, lng }: { lat: number; lng: number }) {
  const { mapsApiKey } = usePublicConfig();
  const boxRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    let ctl: MapController | null = null;
    (async () => {
      try {
        const provider = await getMapProvider(mapsApiKey);
        if (cancelled || !boxRef.current) return;
        ctl = await provider.create(boxRef.current, { lat, lng, zoom: 17 }, () => {});
        if (cancelled) { ctl.destroy(); return; }
        setState("ready");
      } catch { if (!cancelled) setState("error"); }
    })();
    return () => { cancelled = true; ctl?.destroy(); };
  }, [lat, lng, mapsApiKey]);

  return (
    <div className="ad-loc-map" data-testid="admin-map">
      <div ref={boxRef} className="lp-canvas" />
      {state === "ready" && (
        <div className="lp-pin" aria-hidden="true">
          <svg width="34" height="46" viewBox="0 0 34 46"><path d="M17 1C8.7 1 2 7.7 2 16c0 11 15 29 15 29s15-18 15-29C32 7.7 25.3 1 17 1z" fill="#8B1A1A" stroke="#fff" strokeWidth="2" /><circle cx="17" cy="16" r="5.5" fill="#fff" /></svg>
        </div>
      )}
      {state === "loading" && <div className="lp-over">Loading map…</div>}
      {state === "error" && <div className="lp-over err">The map could not be loaded. Use “Open in Google Maps” below.</div>}
    </div>
  );
}
