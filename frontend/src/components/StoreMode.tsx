"use client";

import { createContext, useContext } from "react";

type Mode = { ordering: boolean; whatsapp: string; phone: string };
const Ctx = createContext<Mode>({ ordering: false, whatsapp: "", phone: "" });

/** Whether online ordering is on (admin → Settings). Off = browse-only: products + stock, enquire instead of cart. */
export function StoreModeProvider({ value, children }: { value: Mode; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useStoreMode = () => useContext(Ctx);
