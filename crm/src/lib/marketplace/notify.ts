import "server-only";
import webpush from "web-push";
import { automationClient, automationSecret } from "@/lib/automation/deps";
import { mailConfigured, sendMail } from "@/lib/mail";
import { apnsConfigured, sendApns } from "@/lib/marketplace/apns";
import { getVapid } from "@/lib/marketplace/vapid";
import { isApnsEndpoint } from "@/lib/native-push";
import { roughEstimate, routeEstimate } from "@/lib/route";

type Target = { id: string; name: string; email: string; notify_email: boolean; km: number | null; push: { endpoint: string; p256dh: string; auth: string }[] };
type Sub = { endpoint: string; p256dh: string; auth: string };
type Reminder = { kind: "veille" | "heure"; title: string; date: string; city: string | null; window_start: string; window_end: string; name: string; email: string; push: Sub[] };
type Departure = { job: string; title: string; city: string | null; start: string; minutes_left: number; from_lat: number | null; from_lng: number | null; dest_lat: number; dest_lng: number; online: boolean; name: string; email: string; push: Sub[] };
/** Marge de sécurité ajoutée au temps de trajet (se garer, trouver l'entrée). */
export const DEPARTURE_MARGIN_MIN = 10;
type Batch = { job: { id: string; title: string; date: string; city: string | null; amount: number }; targets: Target[] };

const site = () => `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "proclean-crm.vercel.app"}`;
const eur = (n: number) => `${Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;

/**
 * Distribution : annonce les nouveaux ménages aux nettoyeurs EN LIGNE, par vagues (les mieux placés d'abord).
 * Notification sur le téléphone (push) ; à défaut, e-mail. Au plus un passage toutes les 20 s (sauf `force`).
 */
export async function dispatchTick(o: { force?: boolean } = {}) {
  const a = automationClient(), secret = automationSecret();
  if (!o.force) {
    const { data } = await a.rpc("automation_claim_tick", { p_secret: secret, p_seconds: 20 });
    if (data !== true) return { skipped: true as const };
  }
  const out = { jobs: 0, pushed: 0, mailed: 0, reminders: 0, released: 0, departures: 0 };
  // 1. Nettoyeurs absents : le ménage repart en ligne (avant la distribution, pour qu'il soit reproposé dans ce même passage).
  const gone = ((await a.rpc("automation_release_noshows", { p_secret: secret })).data ?? []) as { title: string; date: string; city: string | null; name: string; email: string }[];
  out.released = gone.length;
  for (const g of gone) {
    if (!mailConfigured()) break;
    await sendMail({ to: process.env.MAIL_ADMIN ?? "contact@procleanempire.com", subject: `Nettoyeur absent — ${g.title}`, text: `${g.name} n'a pas pointé à l'heure pour : ${g.title}${g.city ? ` (${g.city})` : ""}.\n\nLe ménage est remis en ligne et proposé aux autres nettoyeurs de la zone.\nÀ suivre : CRM › Nettoyeurs › Carte en direct.` }).catch(() => undefined);
    await sendMail({ to: g.email, subject: "Ménage retiré — vous n'avez pas pointé", text: `Bonjour ${g.name.split(" ")[0]},\n\nVous n'avez pas pointé à l'heure pour « ${g.title} ». Le ménage a été proposé à un autre nettoyeur.\n\nUn empêchement ? Désistez-vous au moins 24 h avant dans l'application.\n\nProClean Empire` }).catch(() => undefined);
  }
  const r = await a.rpc("automation_pending_notifications", { p_secret: secret });
  const batches = (r.data ?? []) as Batch[];
  const rem = ((await a.rpc("automation_cleaning_reminders", { p_secret: secret })).data ?? []) as Reminder[];
  out.jobs = batches.length;
  const depRes = await a.rpc("automation_departure_candidates", { p_secret: secret });
  const deps = (depRes.error ? [] : depRes.data ?? []) as Departure[];
  const vapid = batches.length || rem.length || deps.length ? await getVapid() : null;
  if (vapid) webpush.setVapidDetails(site(), vapid.public, vapid.private);
  /** Notification sur le téléphone ; à défaut, e-mail. */
  const reach = async (t: { name: string; email: string; push: Sub[] }, title: string, body: string, tag: string, mail: { subject: string; text: string } | null) => {
    let delivered = 0;
    for (const s of t.push) {
      // Application iPhone : envoi par le service d'Apple (les notifications du navigateur n'y existent pas).
      if (isApnsEndpoint(s.endpoint)) {
        if (!apnsConfigured()) continue;
        const r = await sendApns(s.endpoint, { title, body, url: "/nettoyeur", tag });
        if (r.ok) delivered++;
        else if (r.gone) await a.rpc("automation_drop_push", { p_secret: secret, p_endpoint: s.endpoint });
        continue;
      }
      if (!vapid) continue;
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url: "/nettoyeur", tag }), { TTL: 600, urgency: "high" }); delivered++; }
      catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await a.rpc("automation_drop_push", { p_secret: secret, p_endpoint: s.endpoint }); }
    }
    out.pushed += delivered;
    if (!delivered && mail && mailConfigured()) { const m = await sendMail({ to: t.email, ...mail }).catch(() => ({ sent: false as const })); if (m.sent) out.mailed++; }
  };
  const dayFr = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  // 2. Nouveaux ménages, par vagues.
  for (const b of batches) for (const t of b.targets) {
    const body = `${b.job.city ?? "Ménage"}${t.km != null ? ` · à ${String(t.km).replace(".", ",")} km` : ""} · ${eur(b.job.amount)} pour vous`;
    await reach(t, "Nouveau ménage près de vous", body, b.job.id, t.notify_email ? { subject: `Nouveau ménage près de vous — ${eur(b.job.amount)}`, text: `Bonjour ${t.name.split(" ")[0]},\n\nUn ménage vient d'apparaître près de chez vous :\n${body}\n${dayFr(b.job.date)}\n\nOuvrez l'application pour l'accepter : ${site()}/nettoyeur\nLe premier qui accepte l'obtient.\n\nProClean Empire` } : null);
  }
  // 3. Rappels : la veille, et une heure avant.
  for (const m of rem) {
    const hours = `${m.window_start.slice(0, 5).replace(":", "h")} – ${m.window_end.slice(0, 5).replace(":", "h")}`;
    const title = m.kind === "veille" ? "Rappel : ménage demain" : "Votre ménage commence bientôt";
    const body = `${m.title}${m.city ? ` · ${m.city}` : ""} · ${hours}`;
    await reach(m, title, body, `rappel-${m.kind}`, { subject: `${title} — ${m.title}`, text: `Bonjour ${m.name.split(" ")[0]},\n\n${m.kind === "veille" ? "Vous avez un ménage demain" : "Votre ménage commence dans moins d'une heure"} :\n${body}\n${dayFr(m.date)}\n\nEn arrivant, appuyez sur « Je suis sur place » dans l'application : ${site()}/nettoyeur\nSans pointage à l'heure, le ménage est proposé à un autre nettoyeur.\n\nProClean Empire` });
    out.reminders++;
  }
  // 4. Rappel de départ : « partez maintenant », calculé sur le trajet réel (trafic si disponible) depuis la dernière position connue.
  for (const d of deps) {
    if (d.from_lat == null || d.from_lng == null) continue;
    const from = { lat: d.from_lat, lng: d.from_lng }, to = { lat: d.dest_lat, lng: d.dest_lng };
    // Tant qu'il reste largement le temps (deux fois l'estimation à la distance), on n'interroge pas le calcul d'itinéraire.
    if (d.minutes_left > roughEstimate(from, to).minutes * 2 + DEPARTURE_MARGIN_MIN + 15) continue;
    const r = await routeEstimate(from, to);
    if (d.minutes_left > r.minutes + DEPARTURE_MARGIN_MIN) continue;
    const marked = await a.rpc("automation_mark_departure", { p_secret: secret, p_job: d.job });
    if (marked.data !== true) continue;
    const body = `${r.minutes} min de trajet${r.source === "trafic" ? " avec le trafic actuel" : ""} pour « ${d.title} »${d.city ? ` à ${d.city}` : ""}, début à ${d.start.replace(":", " h ")}. Ouvrez l'application et appuyez sur « Je pars ».`;
    await reach(d, "Il est l'heure de partir", body, `depart-${d.job}`, { subject: `Il est l'heure de partir — ${d.title}`, text: `Bonjour ${d.name.split(" ")[0]},\n\n${body}\n\n${site()}/nettoyeur\n\nProClean Empire` });
    out.departures++;
  }
  return out;
}
