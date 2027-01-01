/**
 * Deux applications sortent du même dossier : « PCE » (nettoyeurs et clients) et « PCE Gestion » (le CRM).
 * EXPO_PUBLIC_APP choisit laquelle au moment de la fabrication. Ici : les couleurs du CRM (src/app/globals.css). Un test vérifie qu'elles restent identiques.
 */
export const GESTION = process.env.EXPO_PUBLIC_APP === "gestion";
export const CRM: Record<string, string> = { "background": "#f5f8fc", "foreground": "#0f192e", "card": "#ffffff", "card-foreground": "#101828", "primary": "#004bad", "primary-foreground": "#ffffff", "secondary": "#eef3fc", "secondary-foreground": "#273249", "muted": "#eff3fa", "muted-foreground": "#667085", "destructive": "#b5372c", "destructive-foreground": "#ffffff", "success": "#2f7954", "warning": "#b7781a", "border": "#e3e8f2", "ring": "#004bad" };
/** Arrondis du CRM (tailwind.config.ts). */
export const CRM_ARRONDIS: Record<string, number> = { lg: 10, md: 8, sm: 6 };
