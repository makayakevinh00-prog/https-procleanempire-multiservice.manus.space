import { createAdmin } from "@/lib/supabase/server";
import { isoWeekday, parisToday } from "@/lib/domain/dates";
import { sendMail } from "@/lib/mail";
import { sauvegarder } from "@/lib/sauvegarde";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Chaque nuit : copie chiffrée du CRM envoyée au patron ; le dimanche, les photos en plus. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });

  const db = createAdmin(), jour = parisToday(), to = process.env.MAIL_ADMIN ?? "contact@procleanempire.com";
  const resultats = [];
  for (const photos of isoWeekday(jour) === 7 ? [false, true] : [false]) {
    const r = await sauvegarder({
      phrase: process.env.BACKUP_KEY, jour, photos,
      exporter: async (p) => {
        const { data, error } = await db.rpc("backup_export", { p_photos: p });
        if (error) throw new Error(error.message);
        return data as { lignes: Record<string, number>; contenu: string };
      },
      envoyer: (m) => sendMail({ to, ...m }),
    });
    const echec = "error" in r ? r.error : null;
    // Un échec remonte dans « Actions à faire » ; une réussite reste visible dans le Journal.
    const log = await db.from("email_log").insert({ kind: "sauvegarde", to_email: to, subject: `Sauvegarde du CRM${photos ? " (photos)" : ""}`, ok: !echec, error: echec, origin: "auto" });
    resultats.push({ photos, ...r, ...(log.error ? { journal: log.error.message } : {}) });
  }
  return Response.json({ resultats }, { status: resultats.some((r) => "error" in r) ? 500 : 200 });
}
