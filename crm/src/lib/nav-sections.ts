import {
  Home,
  Users,
  ClipboardList,
  Receipt,
  TrendingUp,
  MessageCircle,
  Target,
  FileText,
  type LucideIcon,
} from "lucide-react";

/** Les 8 entrées du menu. Chaque page existante devient un onglet de sa rubrique : aucune adresse (URL) ne change. */
/** « also » : autres adresses rangées sous le même onglet (ex. les sites d'intervention, sous Territoire). */
export type Tab = { href: string; label: string; also?: string[]; views?: Tab[] };
export type Section = {
  key: string;
  label: string;
  icon: LucideIcon;
  tabs: Tab[];
};

/** Pages proches réunies sous un seul onglet : on passe de l'une à l'autre par un petit sélecteur. */
const view = (label: string, views: Tab[]): Tab => ({ href: views[0].href, label, views, also: views.slice(1).map((v) => v.href) });

export const SECTIONS_NAV: Section[] = [
  { key: "accueil", label: "Accueil", icon: Home, tabs: [{ href: "/", label: "Accueil", also: ["/actions"] }] },
  { key: "clients", label: "Clients", icon: Users, tabs: [{ href: "/clients", label: "Clients" }] },
  {
    key: "prospection",
    label: "Prospection",
    icon: Target,
    tabs: [
      { href: "/prospection", label: "À appeler" },
      { href: "/veille/territoire", label: "Carte et territoire", also: ["/sites"] },
      { href: "/demandes", label: "Demandes du site" },
    ],
  },
  {
    key: "devis",
    label: "Devis & contrats",
    icon: FileText,
    tabs: [
      { href: "/devis", label: "Devis" },
      { href: "/contrats", label: "Contrats" },
      { href: "/catalogue", label: "Catalogue" },
    ],
  },
  {
    key: "terrain",
    label: "Terrain & équipe",
    icon: ClipboardList,
    tabs: [
      view("Planning", [
        { href: "/planning", label: "Semaine" },
        { href: "/calendrier", label: "Calendrier" },
        { href: "/missions", label: "Passages" },
      ]),
      { href: "/conciergerie", label: "Conciergerie" },
      { href: "/sur-place", label: "Sur place" },
      view("Équipe", [
        { href: "/equipe", label: "Agents" },
        { href: "/nettoyeurs", label: "Nettoyeurs indépendants" },
        { href: "/recrutement", label: "Recrutement" },
      ]),
    ],
  },
  {
    key: "argent",
    label: "Argent",
    icon: Receipt,
    tabs: [
      view("Factures", [
        { href: "/factures", label: "Factures" },
        { href: "/facturation-auto", label: "Facturation automatique" },
      ]),
      { href: "/paiements", label: "Paiements" },
      { href: "/fournisseurs", label: "Fournisseurs" },
      { href: "/comptabilite", label: "Comptabilité" },
      view("Analyses", [
        { href: "/analyses", label: "Chiffres" },
        { href: "/activites", label: "Par activité" },
      ]),
    ],
  },
  {
    key: "croissance",
    label: "Croissance",
    icon: TrendingUp,
    tabs: [
      { href: "/croissance", label: "Croissance" },
      { href: "/veille", label: "Veille concurrentielle" },
      { href: "/croissance/aides", label: "Aides publiques" },
      view("Processus et documents", [
        { href: "/processus", label: "Processus" },
        { href: "/documents", label: "Documents" },
      ]),
    ],
  },
  {
    key: "messages",
    label: "Messages",
    icon: MessageCircle,
    tabs: [
      { href: "/boite", label: "Mails clients" },
      { href: "/messages", label: "Agents" },
    ],
  },
];

/** Onglets visibles selon les droits : un onglet groupé reste si au moins une de ses pages est ouverte. */
export function visibleTabs(tabs: Tab[], allowed: (href: string) => boolean): Tab[] {
  return tabs.flatMap((t) => {
    if (!t.views) return allowed(t.href) ? [t] : [];
    const views = t.views.filter((v) => allowed(v.href));
    return views.length ? [{ ...t, href: views[0].href, views, also: views.slice(1).map((v) => v.href) }] : [];
  });
}

/** Menu du profil : réglages et supervision, hors du menu principal. */
export const PROFILE_LINKS: Tab[] = [
  { href: "/acces", label: "Accès et droits" },
  { href: "/parametres", label: "Paramètres" },
  { href: "/journal", label: "Journal" },
  { href: "/compte", label: "Mon compte" },
  { href: "/jarvis/alertes", label: "Alertes JARVIS" },
];

/** Pages à part, trouvables par la recherche Commande K mais sans onglet. */
export const EXTRA_PAGES: Tab[] = [
  { href: "/sites", label: "Sites d'intervention (Territoire)" },
  { href: "/devis/ia", label: "Devis avec l'IA (photos)" },
  {
    href: "/veille/territoire/avance",
    label: "Territoire : objectifs et réglages",
  },
  { href: "/recherche", label: "Recherche" },
];

const inPath = (path: string, href: string) =>
  href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);

/** Onglet actif d'un chemin dans une liste : le plus précis l'emporte (« /veille/territoire » avant « /veille »). */
export function activeTab(path: string, tabs: Tab[]): Tab | null {
  let best: Tab | null = null;
  for (const t of tabs)
    if (
      (inPath(path, t.href) || (t.also ?? []).some((h) => inPath(path, h))) &&
      (!best || t.href.length > best.href.length)
    )
      best = t;
  return best;
}

/** Rubrique d'un chemin (null pour les pages hors rubriques : paramètres, recherche…). */
export function sectionOfPath(
  path: string,
  sections: Section[] = SECTIONS_NAV,
): Section | null {
  let best: { s: Section; len: number } | null = null;
  for (const s of sections) {
    const t = activeTab(path, s.tabs);
    if (t && (!best || t.href.length > best.len))
      best = { s, len: t.href.length };
  }
  return best?.s ?? null;
}

/** Toutes les pages connues du CRM (pour la recherche rapide). */
export function allPages(): Tab[] {
  const seen = new Set<string>(),
    out: Tab[] = [];
  for (const t of [
    ...SECTIONS_NAV.flatMap((s) => s.tabs.flatMap((t) => t.views ?? [t])),
    { href: "/actions", label: "Actions à faire" },
    ...PROFILE_LINKS,
    ...EXTRA_PAGES,
  ])
    if (!seen.has(t.href)) {
      seen.add(t.href);
      out.push(t);
    }
  return out;
}
