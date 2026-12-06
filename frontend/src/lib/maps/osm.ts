// Free fallback used when no Google Maps key is configured (local dev / first deploy).
// OpenStreetMap tiles + Nominatim. Fine for testing; use Google in production.
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { matchState } from "../india";
import type { MapController, MapProvider, MoveHandler, Place } from "./types";

const NOMINATIM = "https://nominatim.openstreetmap.org";

type NomAddress = Record<string, string | undefined>;
type NomResult = { lat: string; lon: string; display_name: string; place_id: number; address?: NomAddress };

function toPlace(r: NomResult, lat?: number, lng?: number): Place {
  const a = r.address ?? {};
  return {
    lat: lat ?? Number(r.lat), lng: lng ?? Number(r.lon),
    formatted: r.display_name ?? "",
    road: a.road ?? a.pedestrian ?? a.footway ?? a.residential ?? "",
    area: a.neighbourhood ?? a.suburb ?? a.quarter ?? a.city_district ?? a.hamlet ?? "",
    city: a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? a.state_district ?? "",
    state: matchState(a.state ?? ""),
    pincode: (a.postcode ?? "").replace(/\s/g, ""),
    placeId: `osm:${r.place_id}`,
  };
}

export const osmProvider: MapProvider = {
  name: "osm",

  async create(el, init, onMove: MoveHandler): Promise<MapController> {
    const map = L.map(el, { zoomControl: true, worldCopyJump: false }).setView([init.lat, init.lng], init.zoom);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    let first = true;
    map.on("moveend", () => {
      if (first) { first = false; return; }
      const c = map.getCenter();
      onMove({ lat: c.lat, lng: c.lng }, map.getZoom());
    });
    setTimeout(() => map.invalidateSize(), 0);
    return {
      setView: (lat, lng, zoom) => map.setView([lat, lng], zoom),
      destroy: () => map.remove(),
    };
  },

  async reverse(lat, lng) {
    try {
      const res = await fetch(`${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=en&lat=${lat}&lon=${lng}`);
      if (!res.ok) return null;
      const data = (await res.json()) as NomResult & { error?: string };
      return data.error ? null : toPlace(data, lat, lng);
    } catch { return null; }
  },

  async search(query) {
    try {
      const res = await fetch(`${NOMINATIM}/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=5&accept-language=en&q=${encodeURIComponent(query)}`);
      if (!res.ok) return [];
      return ((await res.json()) as NomResult[]).map((r) => toPlace(r));
    } catch { return []; }
  },
};
