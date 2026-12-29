import { monthOf, nextMonth } from "./dates";
import { contractVisits, type PlannedVisit, type ScheduleContract } from "./schedule";

/** Marque posée sur un passage annulé par la resynchronisation : lui seul peut revenir si le contrat le redemande. */
export const RETIRED_MARK = "[retiré : contrat modifié]";

export interface ResyncVisit {
  id: string;
  source_key: string | null;
  scheduled_date: string;
  start_time: string | null;
  duration_hours: number | null;
  billable: boolean;
  unit_price_ht: number | null;
  staff_id: string | null;
  assignee: string | null;
  stage: string | null;
  status: "planifie" | "realise" | "annule";
  invoice_id: string | null;
  notes: string | null;
}

export interface ResyncPlan {
  cancel: { id: string; date: string }[];
  update: { id: string; date: string; patch: Record<string, unknown> }[];
  revive: { id: string; date: string }[];
  add: PlannedVisit[];
}

const NOT_STARTED = ["brouillon", "planifiee", "affectee"];
const hm = (t: string | null) => (t ? t.slice(0, 5) : null);

/**
 * Écart entre un contrat et ses passages à venir. Seuls les passages créés par le contrat, strictement après
 * aujourd'hui, pas commencés et pas facturés, sont concernés. Ne modifie rien : l'écart est montré avant d'être appliqué.
 */
export function planResync(k: ScheduleContract & { staff_id?: string | null }, visits: ResyncVisit[], today: string): ResyncPlan {
  const months = [monthOf(today)];
  while (months.length < 13) months.push(nextMonth(months[months.length - 1]!));
  const wanted = months.flatMap((m) => contractVisits([k], m)).filter((v) => v.scheduled_date > today);
  const wantedKeys = new Set(wanted.map((v) => v.source_key));
  const plan: ResyncPlan = { cancel: [], update: [], revive: [], add: [] };
  const prefix = `contract:${k.id}:`;

  for (const v of visits) {
    if (!v.source_key?.startsWith(prefix) || v.scheduled_date <= today || v.invoice_id) continue;
    const day = v.source_key.slice(prefix.length);
    const ref = { id: v.id, date: v.scheduled_date };
    if (v.status === "annule") {
      if (v.notes?.includes(RETIRED_MARK) && wantedKeys.has(v.source_key)) plan.revive.push(ref);
      continue;
    }
    if (v.status !== "planifie" || !NOT_STARTED.includes(v.stage ?? "planifiee")) continue;

    const moved = v.scheduled_date !== day;
    const outside = k.status === "en_cours" || (k.status === "resilie" && !k.end_date)
      || (!!k.end_date && v.scheduled_date > k.end_date) || (!!k.start_date && v.scheduled_date < k.start_date);
    const offPattern = k.status === "actif" && !!k.weekdays?.length && !moved && !wantedKeys.has(v.source_key)
      && monthOf(day) <= months.at(-1)!;
    const noDays = k.status === "actif" && !k.weekdays?.length;
    if (outside || offPattern) { plan.cancel.push(ref); continue; }
    if (noDays || k.status !== "actif") continue;

    const patch: Record<string, unknown> = {};
    if (!moved && k.start_time && hm(k.start_time) !== hm(v.start_time)) patch.start_time = k.start_time;
    if (k.hours_per_visit != null && k.hours_per_visit !== v.duration_hours) patch.duration_hours = k.hours_per_visit;
    const billable = k.billing_mode === "passage";
    if (billable !== v.billable) patch.billable = billable;
    const price = billable ? k.per_visit_amount_ht : null;
    if (price !== v.unit_price_ht && (price != null || !billable)) patch.unit_price_ht = price;
    // Un nettoyeur extérieur (nom sans fiche équipe) n'est jamais remplacé.
    if (k.staff_id && v.staff_id !== k.staff_id && (v.staff_id || !v.assignee)) patch.staff_id = k.staff_id;
    if (Object.keys(patch).length) plan.update.push({ ...ref, patch });
  }

  const existing = new Set(visits.map((v) => v.source_key));
  plan.add = wanted.filter((v) => !existing.has(v.source_key));
  return plan;
}

export const resyncCount = (p: ResyncPlan) => p.cancel.length + p.update.length + p.revive.length + p.add.length;
