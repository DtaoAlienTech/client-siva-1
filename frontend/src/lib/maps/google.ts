/* eslint-disable @typescript-eslint/no-explicit-any */
import { matchState } from "../india";
import type { MapController, MapProvider, MoveHandler, Place } from "./types";

type Comp = { long_name: string; types: string[] };
let loading: Promise<void> | null = null;

function load(key: string): Promise<void> {
  const w = window as any;
  if (w.google?.maps?.importLibrary) return Promise.resolve();
  return (loading ??= new Promise<void>((resolve, reject) => {
    // Google calls this when the key is invalid / not allowed for this site / billing is off
    w.gm_authFailure = () => reject(new Error("Google Maps rejected the API key"));
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&region=IN&language=en`;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("Google Maps failed to load")); };
    document.head.appendChild(s);
  }));
}

const pick = (comps: Comp[], ...types: string[]) => {
  for (const t of types) {
    const c = comps.find((c) => c.types.includes(t));
    if (c) return c.long_name;
  }
  return "";
};

function toPlace(results: any[], lat: number, lng: number): Place | null {
  if (!results?.length) return null;
  const best = results.find((r) => !r.types.includes("plus_code")) ?? results[0];
  // the first result is the most specific; later ones fill gaps (e.g. pincode)
  const comps: Comp[] = [...best.address_components, ...results.flatMap((r) => r.address_components)];
  return {
    lat, lng,
    formatted: best.formatted_address ?? "",
    road: pick(comps, "route"),
    area: pick(comps, "sublocality_level_1", "sublocality", "neighborhood", "sublocality_level_2"),
    city: pick(comps, "locality", "administrative_area_level_3", "administrative_area_level_2"),
    state: matchState(pick(comps, "administrative_area_level_1")),
    pincode: pick(comps, "postal_code").replace(/\s/g, ""),
    placeId: best.place_id ?? "",
  };
}

export function googleProvider(apiKey: string): MapProvider {
  let geocoder: any;
  const getGeocoder = async () => {
    await load(apiKey);
    if (!geocoder) {
      const { Geocoder } = await (window as any).google.maps.importLibrary("geocoding");
      geocoder = new Geocoder();
    }
    return geocoder;
  };

  return {
    name: "google",

    async create(el, init, onMove: MoveHandler): Promise<MapController> {
      await load(apiKey);
      const { Map } = await (window as any).google.maps.importLibrary("maps");
      const map = new Map(el, {
        center: { lat: init.lat, lng: init.lng }, zoom: init.zoom,
        disableDefaultUI: true, zoomControl: true, gestureHandling: "greedy", clickableIcons: false,
      });
      let first = true;
      map.addListener("idle", () => {
        if (first) { first = false; return; }
        const c = map.getCenter();
        onMove({ lat: c.lat(), lng: c.lng() }, map.getZoom());
      });
      return {
        setView: (lat, lng, zoom) => { map.setCenter({ lat, lng }); map.setZoom(zoom); },
        destroy: () => { (window as any).google.maps.event.clearInstanceListeners(map); el.innerHTML = ""; },
      };
    },

    async reverse(lat, lng) {
      const g = await getGeocoder();
      try {
        const { results } = await g.geocode({ location: { lat, lng } });
        return toPlace(results, lat, lng);
      } catch { return null; }
    },

    async search(query) {
      const g = await getGeocoder();
      try {
        const { results } = await g.geocode({ address: query, componentRestrictions: { country: "IN" } });
        return (results as any[]).slice(0, 5).map((r) =>
          toPlace([r], r.geometry.location.lat(), r.geometry.location.lng())).filter(Boolean) as Place[];
      } catch { return []; }
    },
  };
}
