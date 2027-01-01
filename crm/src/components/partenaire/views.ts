import { Building2, CalendarDays, ClipboardList, FileText, House, Menu, Palette, Plug, Shirt, UserPlus, Users, type LucideIcon } from "lucide-react";

/** Icône de chaque rubrique de l'espace client (menu de l'ordinateur, barre du téléphone, écran « Plus »). */
export const VIEW_ICONS: Record<string, LucideIcon> = { tableau: House, menages: ClipboardList, nettoyeurs: Users, equipe: UserPlus, proprietaires: Users, logements: Building2, factures: FileText, calendriers: CalendarDays, linge: Shirt, marque: Palette, api: Plug, plus: Menu };
/** Les rubriques de tous les jours : elles ont leur place dans la barre du bas, avec « Plus ». */
export const DOCK: [string, string][] = [["tableau", "Accueil"], ["menages", "Ménages"], ["logements", "Logements"], ["factures", "Factures"]];
