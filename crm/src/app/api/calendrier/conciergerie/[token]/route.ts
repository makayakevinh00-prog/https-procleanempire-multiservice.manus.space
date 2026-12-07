import { agentClient, isToken } from "@/lib/agent";

export const dynamic = "force-dynamic";

const ymd = (d: string) => d.replace(/-/g, "");
const addOne = (iso: string) => new Date(Date.parse(`${iso}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);

/**
 * Lien d'export d'un logement, à coller dans Airbnb, Abritel ou Booking (« importer un calendrier »).
 * Contient seulement des dates indisponibles (réservations des autres sources et blocages manuels) : aucun nom, montant ni motif.
 * Le lien est le secret ; le régénérer coupe l'ancien.
 */
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const denied = () => new Response("Lien invalide ou remplacé.", { status: 404, headers: { "cache-control": "no-store" } });
  const token = params.token.replace(/\.ics$/, "");
  if (!isToken(token)) return denied();
  const { data, error } = await agentClient().rpc("concierge_feed_events", { p_token: token });
  if (error) return denied();
  const events = ((data as { events?: { uid: string; start: string; end: string }[] })?.events ?? []).filter((e) => e.end > e.start);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ProClean Empire//Conciergerie//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Dates indisponibles",
    ...events.flatMap((e) => ["BEGIN:VEVENT", `UID:${e.uid}@procleanempire`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(e.start)}`, `DTEND;VALUE=DATE:${ymd(e.end || addOne(e.start))}`, "SUMMARY:Indisponible", "TRANSP:OPAQUE", "END:VEVENT"]),
    "END:VCALENDAR"];
  return new Response(lines.join("\r\n") + "\r\n", { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=300", "x-robots-tag": "noindex", "content-disposition": 'inline; filename="indisponible.ics"' } });
}
