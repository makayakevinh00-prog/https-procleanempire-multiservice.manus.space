import { ecranCourant, useEcran } from "./ecran";
import { GESTION } from "./theme";

/** Une page du site qui demande une redirection : l'écran la suit (voir ecrans/page.tsx). */
export class Redirige extends Error { constructor(public url: string) { super("redirection"); } }
export const redirect = (url: string): never => { throw new Redirige(url); };
export const notFound = (): never => { throw new Redirige(GESTION ? "/?error=" + encodeURIComponent("Cette fiche n'existe plus.") : "/connexion"); };
const vide = { refresh() {}, push() {}, replace() {}, back() {} };
export const useRouter = () => useEcran()?.router ?? ecranCourant()?.router ?? vide;
export const usePathname = () => useEcran()?.path ?? "/";
export const useSearchParams = () => { const q = useEcran()?.query ?? {}; return { get: (k: string) => q[k] ?? null, toString: () => new URLSearchParams(q).toString() }; };
