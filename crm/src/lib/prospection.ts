import { addDays, parisToday } from "@/lib/domain/dates";
import { isBusinessDay } from "@/lib/domain/reminders";

/** Types de structure à prospecter. */
export const SEGMENTS = [
  ["conciergerie", "Conciergerie"], ["proprietaire", "Propriétaire Airbnb"], ["entreprise", "Entreprise"],
  ["copropriete", "Copropriété"], ["particulier", "Particulier"], ["autre", "Autre"]
] as const;
export type Segment = (typeof SEGMENTS)[number][0];
export const SEGMENT_LABEL = Object.fromEntries(SEGMENTS) as Record<Segment, string>;
export const isSegment = (v: unknown): v is Segment => SEGMENTS.some(([k]) => k === v);

/** Résultat d'un appel de prospection. */
export const OUTCOMES = [
  ["pas_de_reponse", "Pas de réponse"], ["repondeur", "Répondeur : message laissé"], ["a_rappeler", "À rappeler plus tard"],
  ["interesse", "Intéressé"], ["rdv_pris", "Rendez-vous pris"], ["deja_prestataire", "A déjà un prestataire"],
  ["pas_interesse", "Pas intéressé"], ["faux_numero", "Faux numéro / injoignable"]
] as const;
export type Outcome = (typeof OUTCOMES)[number][0];
export const OUTCOME_LABEL = Object.fromEntries(OUTCOMES) as Record<Outcome, string>;
export const isOutcome = (v: unknown): v is Outcome => OUTCOMES.some(([k]) => k === v);
/** Résultats qui ferment la fiche (plus de rappel, sortie de la liste « à traiter »). */
export const CLOSED_OUTCOMES: Outcome[] = ["pas_interesse", "faux_numero"];
export const isClosed = (o: string | null | undefined) => !!o && (CLOSED_OUTCOMES as string[]).includes(o);

export const OUTCOME_TONE: Record<Outcome, string> = {
  pas_de_reponse: "bg-slate-100 text-slate-700", repondeur: "bg-slate-100 text-slate-700", a_rappeler: "bg-amber-100 text-amber-900",
  interesse: "bg-emerald-100 text-emerald-800", rdv_pris: "bg-[#dbe6fc] text-primary", deja_prestataire: "bg-slate-100 text-slate-700",
  pas_interesse: "bg-red-100 text-red-800", faux_numero: "bg-red-100 text-red-800"
};

/** Choix de rappel proposés après un appel. « auto » = délai adapté au résultat. */
export const CALLBACK_PRESETS = [
  ["auto", "Automatique selon le résultat"], ["demain", "Demain 10 h"], ["3j", "Dans 3 jours"], ["1sem", "Dans 1 semaine"],
  ["1mois", "Dans 1 mois"], ["perso", "Date précise…"], ["aucun", "Aucun rappel"]
] as const;

/** Décalage Paris ↔ UTC (en minutes) à un instant donné. */
function parisOffsetMinutes(at: Date): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(at).filter((x) => x.type !== "literal").map((x) => [x.type, Number(x.value)]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(at.getTime() / 60000) * 60000) / 60000;
}

/** « 2026-12-09 » + « 10:30 » (heure de Paris) → instant UTC ISO. */
export function parisToUtc(date: string, time: string): string {
  const naive = new Date(`${date}T${time}:00Z`);
  let t = new Date(naive.getTime() - parisOffsetMinutes(naive) * 60000);
  t = new Date(naive.getTime() - parisOffsetMinutes(t) * 60000); // 2e passe : changement d'heure
  return t.toISOString();
}

/** Valeur d'un champ <input type="datetime-local"> (« 2026-12-09T10:30 », heure de Paris) → instant UTC ISO, ou null. */
export function localInputToUtc(v: string | null | undefined): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec((v ?? "").trim());
  return m ? parisToUtc(m[1], m[2]) : null;
}

/** Jour ouvré suivant (ni week-end, ni jour férié). */
export function nextWorkday(from: string, minDays = 1): string {
  let d = addDays(from, minDays);
  while (!isBusinessDay(d)) d = addDays(d, 1);
  return d;
}

/** Date de rappel proposée : choix explicite, sinon délai adapté au résultat de l'appel. null = pas de rappel. */
export function callbackFor(outcome: Outcome, preset: string, custom: string | null, today: string = parisToday()): string | null {
  if (preset === "aucun") return null;
  if (preset === "perso") return localInputToUtc(custom);
  const at = (d: string) => parisToUtc(d, "10:00");
  if (preset === "demain") return at(nextWorkday(today));
  if (preset === "3j") return at(nextWorkday(today, 3));
  if (preset === "1sem") return at(nextWorkday(today, 7));
  if (preset === "1mois") return at(nextWorkday(today, 30));
  switch (outcome) { // auto
    case "pas_de_reponse": return at(nextWorkday(today));
    case "repondeur": return at(nextWorkday(today, 2));
    case "interesse": return at(nextWorkday(today, 3));
    case "deja_prestataire": return at(nextWorkday(today, 60));
    default: return null; // a_rappeler : date obligatoire ; rdv_pris, fermés : aucun rappel
  }
}

/** Ville normalisée pour le filtre (« Cergy », « cergy » et « CERGY » forment un seul choix). */
export const cityKey = (c: string | null | undefined) => (c ?? "").trim().toLocaleLowerCase("fr-FR");

/** Classement d'une fiche pour les vues de la page Prospection. */
export type ProspectRow = { id: string; last_call_outcome: string | null; call_count: number | null; next_call_at: string | null; appointment_at: string | null; last_call_at?: string | null };
export function bucketOf(r: ProspectRow, now: Date = new Date()): "ferme" | "rdv" | "retard" | "aujourdhui" | "avenir" | "jamais" | "autre" {
  if (isClosed(r.last_call_outcome)) return "ferme";
  if (r.appointment_at && new Date(r.appointment_at) >= now) return "rdv";
  if (r.next_call_at) {
    const today = parisToday(now);
    const day = parisToday(new Date(r.next_call_at));
    return day < today ? "retard" : day === today ? "aujourdhui" : "avenir";
  }
  // Rendez-vous passé sans rien noter depuis : la fiche ne doit pas disparaître.
  if (r.appointment_at && !(r.last_call_at && new Date(r.last_call_at) > new Date(r.appointment_at))) return "retard";
  return !r.call_count ? "jamais" : "autre";
}

/** Nombre d'appels visés par jour. */
export const DAILY_CALLS = 15;

/**
 * Qui appeler aujourd'hui : seulement des fiches avec un numéro, au plus `size`.
 * Ordre : intéressés à rappeler, rappels du jour, retards (les plus récents d'abord), puis jamais appelés.
 */
export function dayList<T extends ProspectRow & { phone: string | null }>(rows: T[], now: Date = new Date(), size: number = DAILY_CALLS): T[] {
  const rank = (r: T) => {
    const b = bucketOf(r, now);
    if (b === "retard" || b === "aujourdhui") return r.last_call_outcome === "interesse" ? 0 : b === "aujourdhui" ? 1 : 2;
    return b === "jamais" ? 3 : null;
  };
  const time = (r: T) => new Date(r.next_call_at ?? r.appointment_at ?? 0).getTime();
  return rows.flatMap((r) => { const k = r.phone ? rank(r) : null; return k === null ? [] : [{ r, k }]; })
    .sort((a, b) => a.k - b.k || time(b.r) - time(a.r))
    .slice(0, Math.max(size, 0)).map((x) => x.r);
}
