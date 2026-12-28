import Link from "next/link";
import { Phone, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { parisToday } from "@/lib/domain/dates";
import { addDays, dayLabel, hourLabel, lateDays, telHref } from "@/lib/domain/today";
import type { BoardTab } from "@/lib/domain/home-tabs";
import { can, type Perms } from "@/lib/team";
import { formatDate, formatEUR } from "@/lib/utils";

function Call({ phone }: { phone?: string | null }) {
  const href = telHref(phone);
  if (!href) return <span className="shrink-0 text-xs text-muted-foreground">numéro manquant</span>;
  return <a href={href} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-medium text-primary-foreground"><Phone className="h-3.5 w-3.5" /> {phone}</a>;
}

function Block({ title, href, more, empty, children }: { title: string; href: string; more: string; empty: string | null; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle><Link href={href} className="text-xs font-medium text-primary hover:underline">{more}</Link></CardHeader>
      <CardContent>{empty ? <p className="text-sm text-muted-foreground">{empty}</p> : <ul className="divide-y divide-border/70">{children}</ul>}</CardContent>
    </Card>
  );
}

/**
 * L'essentiel du jour, avec des faits précis et un geste par ligne. `perms` nul : le patron (tout voir).
 * Pour l'équipe, chaque bloc n'apparaît que si la section est ouverte ; la base applique les mêmes droits.
 */
export async function TodayBoard({ perms, only }: { perms: Perms | null; only: BoardTab }) {
  const supabase = createClient();
  const TAB: Record<string, BoardTab> = { missions: "planning", conciergerie: "planning", clients: "vendre", devis: "vendre", finances: "argent" };
  // Seuls les blocs de l'onglet ouvert sont chargés.
  const see = (s: Parameters<typeof can>[1]) => TAB[s] === only && (perms === null || can(perms, s, "read"));
  const today = parisToday();
  const until = addDays(today, 2);
  const none = Promise.resolve(null);

  const [visits, invoices, calls, stays, requests, drafts, meetings, pending] = await Promise.all([
    see("missions") ? supabase.from("interventions").select("id, title, scheduled_date, start_time, site_address, assignee, status, clients(name), sites(name, address, city)")
      .gte("scheduled_date", today).lte("scheduled_date", until).neq("status", "annule").order("scheduled_date").order("start_time") : none,
    see("finances") ? supabase.from("invoices").select("id, number, due_date, total_ttc, paid_amount, clients(name, phone, is_reserved)")
      .in("status", ["envoye", "en_retard"]).lt("due_date", today).order("due_date") : none,
    see("clients") ? supabase.from("clients").select("id, name, phone, next_call_at, next_call_note", { count: "exact" })
      .eq("is_reserved", false).neq("status", "inactif").not("next_call_at", "is", null).lt("next_call_at", `${addDays(today, 1)}T00:00:00+01:00`)
      .order("next_call_at", { ascending: false }).limit(8) : none,
    see("conciergerie") ? supabase.from("concierge_stays").select("id, check_in, check_out, concierge_listings(name)")
      .eq("cancelled", false).or(`and(check_in.gte.${today},check_in.lte.${until}),and(check_out.gte.${today},check_out.lte.${until})`).order("check_in") : none,
    see("clients") ? supabase.from("quote_requests").select("id", { count: "exact", head: true }).eq("status", "nouvelle") : none,
    see("devis") ? supabase.from("quotes").select("id", { count: "exact", head: true }).eq("status", "brouillon") : none,
    see("clients") ? supabase.from("clients").select("id, name, phone, appointment_at, appointment_place")
      .eq("is_reserved", false).gte("appointment_at", `${today}T00:00:00+01:00`).order("appointment_at").limit(6) : none,
    see("devis") ? supabase.from("quotes").select("id, number, total_ht, sent_at, clients(name, phone)").eq("status", "envoye").order("sent_at").limit(8) : none
  ]);
  for (const r of [visits, invoices, calls, stays, requests, drafts, meetings, pending]) if (r?.error) throw new Error(r.error.message);

  const v = (visits?.data ?? []) as any[];
  const late = (invoices?.data ?? []) as any[];
  const c = (calls?.data ?? []) as any[];
  const s = (stays?.data ?? []) as any[];
  const lateTotal = late.reduce((a, i) => a + Number(i.total_ttc ?? 0) - Number(i.paid_amount ?? 0), 0);
  const moves = s.flatMap((x) => [
    { id: `${x.id}-in`, date: x.check_in as string, what: "Arrivée", name: x.concierge_listings?.name ?? "Logement" },
    { id: `${x.id}-out`, date: x.check_out as string, what: "Départ", name: x.concierge_listings?.name ?? "Logement" }
  ]).filter((m) => m.date >= today && m.date <= until).sort((a, b) => a.date.localeCompare(b.date));
  const rdv = (meetings?.data ?? []) as any[];
  const waiting = (pending?.data ?? []) as any[];
  const nRequests = requests?.count ?? 0, nDrafts = drafts?.count ?? 0;

  return (
    <section aria-label="Aujourd'hui" className="mt-4 grid items-start gap-4 lg:grid-cols-2">
      {visits && (
        <Block title="Passages sur 3 jours" href="/planning" more="Planning" empty={v.length ? null : "Aucun passage prévu."}>
          {v.map((m) => {
            const address = m.sites?.address ? `${m.sites.address}${m.sites.city ? `, ${m.sites.city}` : ""}` : m.site_address;
            return (
              <li key={m.id} className="py-2.5 text-sm">
                <Link href={`/missions/${m.id}`} className="font-medium text-foreground hover:underline">{dayLabel(m.scheduled_date, today)} · {hourLabel(m.start_time)} · {m.clients?.name ?? m.sites?.name ?? m.title}</Link>
                <div className="text-[13px] text-muted-foreground">{m.status === "realise" ? "Fait" : m.assignee || "Personne n'est prévu"}</div>
                {address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline"><MapPin className="h-3.5 w-3.5 shrink-0" /> {address}</a>}
              </li>
            );
          })}
        </Block>
      )}
      {invoices && (
        <Block title={late.length ? `Argent en retard : ${formatEUR(lateTotal)}` : "Argent en retard"} href="/factures?statut=en_retard" more="Factures" empty={late.length ? null : "Aucun retard."}>
          {late.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <Link href={`/factures/${i.id}`} className="min-w-0 hover:underline">
                <span className="block font-medium text-foreground">{i.clients?.name} · {formatEUR(Number(i.total_ttc) - Number(i.paid_amount ?? 0))}</span>
                <span className="block text-[13px] text-muted-foreground">{i.number} · {lateDays(i.due_date, today)} j de retard{i.clients?.is_reserved ? " · contact réservé" : ""}</span>
              </Link>
              <Call phone={i.clients?.phone} />
            </li>
          ))}
        </Block>
      )}
      {calls && (
        <Block title={`À rappeler : ${calls.count ?? c.length}`} href="/prospection" more="Tous les appels" empty={c.length ? null : "Aucun rappel prévu."}>
          {c.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <Link href={`/clients/${p.id}`} className="min-w-0 hover:underline">
                <span className="block font-medium text-foreground">{p.name}</span>
                <span className="block text-[13px] text-muted-foreground">Prévu le {formatDate(String(p.next_call_at).slice(0, 10))}{p.next_call_note ? ` · ${p.next_call_note}` : ""}</span>
              </Link>
              <Call phone={p.phone} />
            </li>
          ))}
        </Block>
      )}
      {meetings && (
        <Block title="Prochains rendez-vous" href="/prospection" more="Prospection" empty={rdv.length ? null : "Aucun rendez-vous fixé."}>
          {rdv.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <Link href={`/clients/${p.id}`} className="min-w-0 hover:underline">
                <span className="block font-medium text-foreground">{p.name}</span>
                <span className="block text-[13px] text-muted-foreground">{new Date(p.appointment_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{p.appointment_place ? ` · ${p.appointment_place}` : ""}</span>
              </Link>
              <Call phone={p.phone} />
            </li>
          ))}
        </Block>
      )}
      {pending && (
        <Block title="Devis envoyés, sans réponse" href="/devis" more="Devis" empty={waiting.length ? null : "Aucun devis en attente."}>
          {waiting.map((q) => (
            <li key={q.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <Link href={`/devis/${q.id}`} className="min-w-0 hover:underline">
                <span className="block font-medium text-foreground">{q.clients?.name} · {formatEUR(Number(q.total_ht ?? 0))} HT</span>
                <span className="block text-[13px] text-muted-foreground">{q.number}{q.sent_at ? ` · envoyé le ${formatDate(String(q.sent_at).slice(0, 10))}` : ""}</span>
              </Link>
              <Call phone={q.clients?.phone} />
            </li>
          ))}
        </Block>
      )}
      {stays && (
        <Block title="Arrivées et départs" href="/conciergerie" more="Conciergerie" empty={moves.length ? null : "Aucun mouvement enregistré sur 3 jours."}>
          {moves.map((m) => <li key={m.id} className="py-2.5 text-sm"><span className="font-medium text-foreground">{dayLabel(m.date, today)}</span> · {m.what} · {m.name}</li>)}
        </Block>
      )}
      {(nRequests > 0 || nDrafts > 0) && (
        <p className="text-sm text-secondary-foreground lg:col-span-2">
          {nRequests > 0 && <Link href="/demandes" className="font-medium text-primary hover:underline">{nRequests} demande(s) du site à traiter</Link>}
          {nRequests > 0 && nDrafts > 0 && " · "}
          {nDrafts > 0 && <Link href="/devis" className="font-medium text-primary hover:underline">{nDrafts} devis en brouillon</Link>}
        </p>
      )}
    </section>
  );
}
