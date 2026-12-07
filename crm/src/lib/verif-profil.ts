/**
 * Profils de tolérance du contrôle par IA, selon le type de lieu. Fonctions pures : utilisables côté serveur (analyse) comme côté téléphone (captures).
 * - « airbnb » : requêtes au modèle d'origine (aucun changement de prompt, de seuil ni d'images), mais au plus 2 reprises ; ensuite les points restants sont notés pour la direction.
 * - « inconnu » : comportement d'origine, strict (aucun changement de prompt, de seuil ni de nombre de reprises).
 * - « bureaux » et « commerce » : l'essentiel seulement. Chaque écart a une gravité ; seul un écart « bloquant » demande une reprise, et au plus une fois.
 */
export type ProfilId = "airbnb" | "bureaux" | "commerce" | "inconnu";
export type Gravite = "bloquant" | "a_noter";

export type Profil = {
  id: ProfilId;
  label: string;
  /** Vrai pour bureaux et commerces : prompt « essentiel », gravité des écarts, plafond de reprises. */
  tolerant: boolean;
  /** Reprises demandées au plus (null = pas de plafond, comme avant). Au-delà, tout écart devient « à noter » et le ménage part à la validation. */
  maxReprises: number | null;
  /** Plafonds de la liste de tâches et du compte rendu. */
  maxTasks: number;
  maxItems: number;
  maxRefilm: number;
  maxTips: number;
  maxRemaining: number;
  /** Images envoyées au modèle : fin, arrivée, référence du propriétaire. */
  afterImages: number;
  beforeImages: number;
  refImages: number;
  /** Captures prises par le téléphone : nombre, intervalle, taille et qualité JPEG. */
  capture: {
    maxFrames: number;
    everyMs: number;
    maxPx: number;
    quality: number;
  };
  /** Longueur maximale des réponses du modèle. */
  tokensBefore: number;
  tokensAfter: number;
};

// Valeurs d'origine (avant ce changement) : 14 captures 1280 px qualité 0,7 ; 14 tâches ; 12 points à reprendre ; 16 images de fin, 12 d'arrivée, 4 de référence.
const STRICT = {
  tolerant: false,
  maxReprises: null,
  maxTasks: 14,
  maxItems: 14,
  maxRefilm: 5,
  maxTips: 6,
  maxRemaining: 12,
  afterImages: 16,
  beforeImages: 12,
  refImages: 4,
  capture: { maxFrames: 14, everyMs: 2500, maxPx: 1280, quality: 0.7 },
  tokensBefore: 4000,
  tokensAfter: 4000,
} as const;
const LIGHT = {
  tolerant: true,
  maxReprises: 1,
  maxTasks: 6,
  maxItems: 5,
  maxRefilm: 1,
  maxTips: 0,
  maxRemaining: 3,
  afterImages: 8,
  beforeImages: 8,
  refImages: 0,
  capture: { maxFrames: 8, everyMs: 3000, maxPx: 1024, quality: 0.6 },
  tokensBefore: 1800,
  tokensAfter: 1500,
} as const;

export const PROFILS: Record<ProfilId, Profil> = {
  inconnu: { id: "inconnu", label: "Lieu non précisé", ...STRICT },
  // Airbnb : mêmes requêtes que le réglage d'origine, seul le plafond de reprises change (2 au plus).
  airbnb: { id: "airbnb", label: "Logement / Airbnb", ...STRICT, maxReprises: 2 },
  bureaux: {
    id: "bureaux",
    label: "Bureaux et locaux professionnels",
    ...LIGHT,
  },
  commerce: { id: "commerce", label: "Commerce", ...LIGHT },
};

const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const RE_AIRBNB =
  /airbnb|conciergerie|saisonn|logement|studio|appartement|colocation|\bgite\b|villa|chambre d|\bt[1-5]\b|\bf[1-5]\b/;
const RE_BUREAUX =
  /bureau|open.?space|\bsiege\b|societe|agence|cabinet|coworking|plateau|locaux|entreprise|recyclage|entrepot|atelier|immeuble|parties? communes?|copropriete/;
const RE_COMMERCE =
  /commerce|boutique|magasin|restaurant|optique|salon de|vitrine|enseigne|showroom|pharmacie|boulangerie/;

/**
 * Type de lieu d'un ménage. Ordre : type déclaré (si la base le fournit un jour), logement rattaché à une conciergerie (Airbnb),
 * puis mots du titre / du client. Dans le doute : « inconnu », donc comportement d'origine.
 *
 * POINT D'EXTENSION : aujourd'hui la base n'a PAS de champ « type de lieu » ; le type est donc deviné par les mots du titre et du client
 * (RE_AIRBNB / RE_BUREAUX / RE_COMMERCE ci-dessus). Le jour où un champ « type de lieu » existera sur le chantier (ex. colonne `site_type`
 * avec les valeurs airbnb / bureaux / commerce), il suffira de le renvoyer dans `brief.site_type` (RPC automation_job_brief) : il est déjà lu
 * ici en premier (`siteType`) et passe avant les mots du titre. Aucun autre changement de code n'est nécessaire. Ne pas créer ce champ sans accord.
 */
export function detectProfil(i: {
  siteType?: string | null;
  hasListing?: boolean | null;
  title?: string | null;
  client?: string | null;
}): ProfilId {
  const declared = norm(i.siteType);
  if (
    declared === "airbnb" ||
    declared === "bureaux" ||
    declared === "commerce"
  )
    return declared;
  if (i.hasListing) return "airbnb";
  const t = `${norm(i.title)} ${norm(i.client)}`;
  if (RE_AIRBNB.test(t)) return "airbnb";
  if (RE_BUREAUX.test(t)) return "bureaux";
  if (RE_COMMERCE.test(t)) return "commerce";
  return "inconnu";
}
export const profilOf = (i: Parameters<typeof detectProfil>[0]): Profil =>
  PROFILS[detectProfil(i)];

/** Garde `max` éléments répartis sur toute la liste, dans l'ordre d'origine (chronologique). */
export function pickEvenly<T>(list: T[], max: number): T[] {
  if (max <= 0) return [];
  if (list.length <= max) return list;
  if (max === 1) return [list[list.length - 1]!];
  return Array.from(
    { length: max },
    (_, k) => list[Math.round((k * (list.length - 1)) / (max - 1))]!,
  );
}

export type Ecart = { zone: string; why: string };
/**
 * Plafond de reprises : si le ménage a déjà été repris `deja` fois et que le profil n'en permet pas plus (bureaux, commerce : 1 ; Airbnb : 2),
 * les points restants passent en « à noter » et le verdict redevient « ok » (la direction ou la validation automatique prend le relais).
 * Sans plafond (lieu inconnu) : rien ne change.
 */
export function capReprises<
  R extends {
    remaining: Ecart[];
    noted?: Ecart[];
    verdict: "ok" | "reprise";
    summary: string;
    rework_minutes?: number | null;
    reprises?: number;
  },
>(report: R, deja: number, profil: Profil): R {
  const prev = Math.max(0, Math.floor(deja) || 0);
  if (profil.maxReprises === null) return report;
  if (report.verdict === "reprise" && prev >= profil.maxReprises) {
    return {
      ...report,
      noted: [...(report.noted ?? []), ...report.remaining].slice(0, 8),
      remaining: [],
      verdict: "ok",
      rework_minutes: null,
      reprises: prev,
      summary:
        `Ménage terminé après ${prev} reprise${prev > 1 ? "s" : ""}. Les points restants sont notés pour la direction : aucune nouvelle reprise demandée.`,
    };
  }
  return { ...report, reprises: prev + (report.verdict === "reprise" ? 1 : 0) };
}
