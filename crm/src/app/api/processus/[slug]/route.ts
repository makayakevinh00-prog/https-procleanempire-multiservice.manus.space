import { getAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { pdfResponse } from "@/lib/pdf/load";
import { renderProcessusPdf } from "@/lib/pdf-next/render";
import { refOf } from "@/lib/pdf-next/processus";
import { PROCESSUS } from "@/lib/processus";

export const dynamic = "force-dynamic";

/** PDF d'un process interne : réservé aux personnes connectées au CRM (dirigeant ou équipe). */
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const access = await getAccess();
  if (access.kind !== "owner" && access.kind !== "team") return new Response("Accès refusé", { status: 403 });
  const index = PROCESSUS.findIndex((p) => p.slug === params.slug);
  const p = PROCESSUS[index];
  if (!p || p.statut !== "ecrit") return new Response("Process introuvable", { status: 404 });
  const settings = await getSettings(createClient());
  const bytes = await renderProcessusPdf(p, refOf(p, index), settings);
  return pdfResponse(bytes, `processus-${p.slug}.pdf`);
}
