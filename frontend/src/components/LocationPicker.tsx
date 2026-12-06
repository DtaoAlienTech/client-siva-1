"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePublicConfig } from "./PublicConfig";
import { getMapProvider, type MapController, type MapProvider, type Place } from "@/lib/maps";

export type PickedLocation = Place & { accuracy: number | null };

const INDIA = { lat: 21.0, lng: 78.5, zoom: 5 };
const MIN_ZOOM = 16;            // pin must be zoomed to street level to count as "exact"

export default function LocationPicker({ onChange }: { onChange: (p: PickedLocation | null) => void }) {
  const { mapsApiKey } = usePublicConfig();
  const boxRef = useRef<HTMLDivElement>(null);
  const providerRef = useRef<MapProvider | null>(null);
  const ctlRef = useRef<MapController | null>(null);
  const reqRef = useRef(0);                                  // ignore stale reverse-geocode answers
  const geoRef = useRef<{ lat: number; lng: number; acc: number } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [place, setPlace] = useState<PickedLocation | null>(null);
  const [resolving, setResolving] = useState(false);
  const [zoomHint, setZoomHint] = useState(false);
  const [note, setNote] = useState("");
  const [locating, setLocating] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);

  const handleMove = useCallback((c: { lat: number; lng: number }, zoom: number) => {
    const id = ++reqRef.current;
    if (zoom < MIN_ZOOM) {
      setPlace(null); setZoomHint(true); setResolving(false); onChangeRef.current(null);
      return;
    }
    setZoomHint(false); setResolving(true);
    providerRef.current?.reverse(c.lat, c.lng).then((p) => {
      if (id !== reqRef.current) return;
      setResolving(false);
      if (!p) { setPlace(null); onChangeRef.current(null); setNote("Could not read the address for this spot. Move the pin slightly or search again."); return; }
      setNote("");
      const g = geoRef.current;
      // keep GPS accuracy only if the pin is still where the GPS put it (~50 m)
      const acc = g && Math.abs(g.lat - c.lat) < 0.0005 && Math.abs(g.lng - c.lng) < 0.0005 ? g.acc : null;
      const picked = { ...p, accuracy: acc };
      setPlace(picked); onChangeRef.current(picked);
    });
  }, []);

  const locate = useCallback(() => {
    if (!navigator.geolocation) { setNote("Your browser does not support location. Search your area or drag the map."); return; }
    setLocating(true); setNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        geoRef.current = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy) };
        ctlRef.current?.setView(pos.coords.latitude, pos.coords.longitude, 18);
      },
      (err) => {
        setLocating(false);
        setNote(err.code === 1
          ? "Location access is blocked. Allow it in your browser settings, or search your area / drag the map."
          : "Could not detect your location. Search your area or drag the map to your doorstep.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, []);

  // create the map once (re-created only if the key changes)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const provider = await getMapProvider(mapsApiKey);
        if (cancelled || !boxRef.current) return;
        providerRef.current = provider;
        ctlRef.current = await provider.create(boxRef.current, INDIA, handleMove);
        if (cancelled) { ctlRef.current.destroy(); return; }
        setStatus("ready");
        // if the visitor already allowed location for this site, use it straight away
        const perm = await navigator.permissions?.query({ name: "geolocation" as PermissionName }).catch(() => null);
        if (!cancelled && perm?.state === "granted") locate();
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => { cancelled = true; ctlRef.current?.destroy(); ctlRef.current = null; };
  }, [mapsApiKey, handleMove, locate]);

  // NOTE: not a <form> — this component lives inside the checkout <form> and forms can't nest
  const doSearch = async () => {
    if (!q.trim() || !providerRef.current) return;
    setResults(await providerRef.current.search(q.trim()));
  };
  const choose = (r: Place) => {
    setResults(null); setQ("");
    geoRef.current = null;
    ctlRef.current?.setView(r.lat, r.lng, 18);
  };

  return (
    <div className="lp">
      <div className="lp-bar">
        <button type="button" className="btn-d lp-loc" onClick={locate} disabled={locating || status !== "ready"}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg>
          {locating ? "Detecting…" : "Use my current location"}
        </button>
        <div className="lp-search" role="search">
          <input className="inp" type="search" placeholder="Search area, street or landmark" aria-label="Search location"
                 value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setResults(null); }} maxLength={120}
                 onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void doSearch(); } }} />
          <button type="button" className="lp-go" aria-label="Search location" onClick={() => void doSearch()}>Search</button>
        </div>
      </div>

      {results && (
        <ul className="lp-results">
          {results.length === 0 && <li className="lp-none">No places found. Try a nearby landmark or area name.</li>}
          {results.map((r, i) => (
            <li key={i}><button type="button" onClick={() => choose(r)}>{r.formatted}</button></li>
          ))}
        </ul>
      )}

      <div className="lp-map" data-testid="map">
        <div ref={boxRef} className="lp-canvas" />
        {status === "ready" && (
          <div className="lp-pin" aria-hidden="true">
            <svg width="34" height="46" viewBox="0 0 34 46"><path d="M17 1C8.7 1 2 7.7 2 16c0 11 15 29 15 29s15-18 15-29C32 7.7 25.3 1 17 1z" fill="#8B1A1A" stroke="#fff" strokeWidth="2" /><circle cx="17" cy="16" r="5.5" fill="#fff" /></svg>
          </div>
        )}
        {status === "loading" && <div className="lp-over">Loading map…</div>}
        {status === "error" && <div className="lp-over err">The map could not be loaded. Please check your connection and refresh the page.</div>}
      </div>

      <div className={`lp-addr${place ? " ok" : ""}`} aria-live="polite">
        {place ? (
          <>
            <span className="lp-tick" aria-hidden="true">✓</span>
            <div>
              <strong>{[place.road, place.area].filter(Boolean).join(", ") || "Selected location"}</strong>
              <small>{place.formatted}</small>
              {place.accuracy !== null && <small>GPS accuracy ≈ {place.accuracy} m</small>}
            </div>
          </>
        ) : resolving ? (
          <span>Finding the address…</span>
        ) : (
          <span>{zoomHint || status !== "ready" ? "Tap “Use my current location”, or search and zoom in until the pin is on your doorstep." : "Move the map so the pin is exactly at your delivery spot."}</span>
        )}
      </div>
      {note && <p className="f-err" role="alert">{note}</p>}
    </div>
  );
}
