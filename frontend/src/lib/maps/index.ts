import type { MapProvider } from "./types";

/** Google Maps when a key is configured, otherwise the free OpenStreetMap fallback. */
export async function getMapProvider(googleKey: string): Promise<MapProvider> {
  if (googleKey) return (await import("./google")).googleProvider(googleKey);
  return (await import("./osm")).osmProvider;
}
export type { MapController, MapProvider, Place } from "./types";
