/** Essai automatique : chaque écran dit s'il s'est affiché ou non (voir visiteur.ts). Sans essai, rien n'écoute. */
export const visite: { note?: (path: string, etat: "ok" | "ko" | "renvoi", detail: string) => void } = {};
