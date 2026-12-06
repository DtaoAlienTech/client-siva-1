"use client";

import { createContext, useContext } from "react";

// Runtime (not build-time) config passed from the server layout, so keys can be
// changed in .env without rebuilding the image. Both values are public by design
// (restrict them by domain in the Google console).
export type PublicConfig = { googleClientId: string; mapsApiKey: string };
const Ctx = createContext<PublicConfig>({ googleClientId: "", mapsApiKey: "" });

export function PublicConfigProvider({ value, children }: { value: PublicConfig; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const usePublicConfig = () => useContext(Ctx);
