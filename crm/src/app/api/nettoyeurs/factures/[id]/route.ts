import { isOwner } from "@/lib/auth";
import { createAdmin } from "@/lib/supabase/server";
import { renderPayoutInvoice } from "@/lib/payout-invoice";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Autofacture d'un nettoyeur en PDF (réservé au patron : contient le SIRET du prestataire). */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  if (!(await isOwner())) return new Response("Accès refusé", { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return new Response("Identifiant invalide", { status: 400 });
  const r = await renderPayoutInvoice(createAdmin(), params.id);
  if (!r) return new Response("Facture introuvable", { status: 404 });
  return new Response(Buffer.from(r.bytes), { headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${r.filename}"`, "cache-control": "no-store" } });
}
