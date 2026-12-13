import { createClient } from "@/lib/supabase/server";
import { num } from "@/lib/data";
import type { ServiceOption } from "@/components/crm/lines-editor";

export async function loadServices(supabase: ReturnType<typeof createClient>): Promise<ServiceOption[]> {
  const { data } = await supabase.from("services").select("id, code, name, description, unit, unit_price_ht, vat_rate, duration_hours, materials_cost_ht, target_margin_pct").eq("active", true).order("code");
  return (data ?? []).map((s: any) => ({ ...s, unit_price_ht: num(s.unit_price_ht), vat_rate: num(s.vat_rate), duration_hours: s.duration_hours == null ? null : num(s.duration_hours), materials_cost_ht: num(s.materials_cost_ht ?? 0), target_margin_pct: s.target_margin_pct == null ? null : num(s.target_margin_pct) }));
}
