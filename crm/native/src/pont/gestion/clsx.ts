type Classe = string | number | null | undefined | boolean | Record<string, unknown> | Classe[];
const plat = (x: Classe): string => (!x || x === true ? "" : typeof x === "string" || typeof x === "number" ? String(x) : Array.isArray(x) ? x.map(plat).filter(Boolean).join(" ") : Object.keys(x).filter((k) => x[k]).join(" "));
export const clsx = (...c: Classe[]) => plat(c);
export default clsx;
/** La dernière classe écrite l'emporte déjà dans tw.ts. */
export const twMerge = (c: string) => c;
