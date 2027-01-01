import type { ReactNode } from "react";

/** Autour de chaque écran. PCE n'ajoute rien ici ; PCE Gestion y met sa connexion et son menu (cadre.gestion.tsx). */
export type Cadre = { garde: (path: string) => Promise<string | null>; lectures: () => number; Haut: (p: { path: string; natif?: boolean; query?: Record<string, string> }) => ReactNode; Scene: (p: { children: ReactNode }) => ReactNode; Bas: (p: { path: string }) => ReactNode; Entete: (p: { path: string }) => ReactNode };
const cadre: Cadre = { garde: async () => null, lectures: () => 0, Haut: () => null, Scene: ({ children }) => children, Bas: () => null, Entete: () => null };
export default cadre;
