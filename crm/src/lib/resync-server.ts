import { createClient } from "@/lib/supabase/server";
import { planResync, type ResyncPlan, type ResyncVisit } from "@/lib/domain/resync";
import { parisToday } from "@/lib/domain/dates";
import { numOrNull } from "@/lib/data";

/** Écart actuel entre la fiche contrat et ses passages à venir (lecture seule). */
export async function loadResync(contractId: string): Promise<ResyncPlan | null> {
  const sb = createClient();
  const { data: k } = await sb.from("contracts").select("*").eq("id", contractId).maybeSingle();
  if (!k) return null;
  const { data: rows, error } = await sb.from("interventions")
    .select("id, source_key, scheduled_date, start_time, duration_hours, billable, unit_price_ht, staff_id, assignee, stage, status, invoice_id, notes")
    .eq("contract_id", contractId).gte("scheduled_date", parisToday()).limit(1000);
  // Lecture incomplète : ne rien proposer plutôt que d'ajouter des passages qui existent déjà.
  if (error || (rows?.length ?? 0) >= 1000) return null;
  const visits = (rows ?? []).map((v: any) => ({ ...v, duration_hours: numOrNull(v.duration_hours), unit_price_ht: numOrNull(v.unit_price_ht) })) as ResyncVisit[];
  return planResync(
    { ...(k as any), per_visit_amount_ht: numOrNull(k.per_visit_amount_ht), hours_per_visit: numOrNull(k.hours_per_visit) },
    visits, parisToday(),
  );
}
