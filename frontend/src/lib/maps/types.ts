export type Place = {
  lat: number;
  lng: number;
  formatted: string;   // full address line from the map provider
  road: string;        // street / road name
  area: string;        // locality / neighbourhood
  city: string;
  state: string;       // one of STATES, or ""
  pincode: string;
  placeId: string;
};

export type MapController = {
  setView(lat: number, lng: number, zoom: number): void;
  destroy(): void;
};

/** Fires after every map move (drag, zoom, programmatic) except the very first render. */
export type MoveHandler = (center: { lat: number; lng: number }, zoom: number) => void;

export type MapProvider = {
  name: "google" | "osm";
  create(el: HTMLElement, init: { lat: number; lng: number; zoom: number }, onMove: MoveHandler): Promise<MapController>;
  reverse(lat: number, lng: number): Promise<Place | null>;
  search(query: string): Promise<Place[]>;
};
