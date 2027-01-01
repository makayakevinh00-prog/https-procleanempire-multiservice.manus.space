import { agentClient, isToken } from "@/lib/agent";
import { buildPdf, pdfResponse } from "@/lib/pdf/load";
import type { ClientInvoice } from "@/lib/partner-invoices";
import { createAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** PDF d'une facture pour le client : seulement une facture que son propre espace lui montre déjà. */
export async function GET(_: Request, { params }: { params: { token: string; id: string } }) {
  if (!isToken(params.token) || !/^[0-9a-f-]{36}$/.test(params.id)) return new Response("Lien non valide", { status: 400 });
  const { data, error } = await agentClient().rpc("partner_invoices", { p_secret: params.token });
  const mine = error ? null : (data as { invoices: ClientInvoice[] }).invoices.find((i) => i.id === params.id);
  if (!mine) return new Response("Facture introuvable", { status: 404 });
  const r = await buildPdf("facture", mine.id, { db: createAdmin() });
  if (!r) return new Response("Facture introuvable", { status: 404 });
  const res = pdfResponse(r.bytes, r.filename);
  res.headers.set("Content-Disposition", `inline; filename="${r.filename}"`);
  return res;
}
