/** Onglets de l'accueil : une seule liste de sujets à la fois. */
export const HOME_TABS = [
  { key: "objectifs", label: "Objectifs" },
  { key: "a-faire", label: "À faire" },
  { key: "planning", label: "Planning" },
  { key: "vendre", label: "Vendre" },
  { key: "argent", label: "Argent" }
] as const;
export type HomeTab = (typeof HOME_TABS)[number]["key"];
export type BoardTab = "planning" | "vendre" | "argent";

export const homeTab = (v: unknown): HomeTab => HOME_TABS.find((t) => t.key === v)?.key ?? "objectifs";
