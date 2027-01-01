import { jar } from "./coffre";
import { SITE } from "./ecran";
/** Codes et liens montrés une seule fois (invitation, lien d'un agent…) : gardés deux minutes en mémoire, jamais sur le téléphone. */
const fois = new Map<string, { v: string; fin: number }>();
export const garde = (l: Record<string, string>) => { for (const [k, v] of Object.entries(l)) fois.set(k, { v, fin: Date.now() + 120_000 }); };
export const cookies = () => ({ ...jar, get: (k: string) => { const x = fois.get(k); if (x && x.fin > Date.now()) return { name: k, value: x.v }; fois.delete(k); return jar.get(k); } });
export const headers = () => ({ get: (k: string) => (k === "host" ? SITE.replace(/^https?:\/\//, "") : k === "x-forwarded-proto" ? SITE.split(":")[0]! : null) });
