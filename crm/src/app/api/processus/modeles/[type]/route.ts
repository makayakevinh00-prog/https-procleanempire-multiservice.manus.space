import { getAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { pdfResponse } from "@/lib/pdf/load";
import { renderContractPdf, renderEntrepreneurContractPdf } from "@/lib/pdf-next/render";
import { modeleDe } from "@/lib/processus/modeles";

export const dynamic = "force-dynamic";

/** Modèle de contrat vierge (exemple à lire avant signature) : mêmes clauses que le vrai contrat, champs à compléter en bleu. */
export async function GET(_req: Request, { params }: { params: { type: string } }) {
  const access = await getAccess();
  if (access.kind !== "owner" && access.kind !== "team") return new Response("Accès refusé", { status: 403 });
  const m = modeleDe(params.type);
  if (!m) return new Response("Modèle introuvable", { status: 404 });
  const settings = await getSettings(createClient());
  const bytes = m.category
    ? await renderContractPdf({
        category: m.category, ref: "MODÈLE", site: null,
        client: { name: "", kind: null, address: null, postal_code: null, city: null, phone: null, email: null, siret: null },
        contract: { label: "", billing_mode: m.category === "airbnb" ? "passage" : "mensuel", monthly_amount_ht: null, per_visit_amount_ht: null, terms: null, start_date: null, end_date: null, visits_per_week: null, weekdays: null, start_time: null, hours_per_visit: null, notes: null }
      }, settings, "[ nom du client ]")
    : await renderEntrepreneurContractPdf({ ref: "MODÈLE", months: 12, monthlyHt: null }, settings);
  return pdfResponse(bytes, `modele-contrat-${m.type}.pdf`);
}
