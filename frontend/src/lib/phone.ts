/** "7702876627, 9493156627" → [{ tel: "+917702876627", label: "+91 77028 76627" }, …] */
export function parsePhones(raw: string) {
  return raw.split(/[,\n]/).map((p) => p.replace(/\D/g, "").replace(/^(91)?(?=\d{10}$)/, "")).filter((d) => d.length === 10)
    .map((d) => ({ tel: `+91${d}`, label: `+91 ${d.slice(0, 5)} ${d.slice(5)}` }));
}
