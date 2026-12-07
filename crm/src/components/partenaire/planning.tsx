import Link from "next/link";
import { AlertTriangle, CalendarClock, Gauge, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Stat } from "@/components/ui/stat";
import { dayFr, eur } from "@/lib/cleaner-ui";

export type Plan = {
  today: string; days: number;
  listings: { id: string; name: string }[];
  stays: { l: string; in: string; out: string; src: string }[];
  blocks: { l: string; start: string; end: string }[];
  jobs: { id: string; l: string | null; date: string; status: string; has_cleaner: boolean; arrived: boolean }[];
  alerts: { unassigned: { id: string; listing: string; date: string; start: string }[]; redo: { id: string; listing: string; date: string }[]; tight: { listing: string; date: string }[] };
  kpi: { done_month: number; redo_month: number; cost_month: number; avg_minutes: number | null; occupancy_pct: number | null; by_listing: { listing: string; n: number; cost: number }[] };
};

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const WD = ["D", "L", "M", "M", "J", "V", "S"];
const wd = (iso: string) => WD[new Date(`${iso}T12:00:00Z`).getUTCDay()]!;
const JOB_DOT: Record<string, string> = { ouverte: "bg-orange-500", acceptee: "bg-primary", a_verifier: "bg-violet-500", a_reprendre: "bg-red-600", validee: "bg-emerald-500" };
const JOB_TXT: Record<string, string> = { ouverte: "recherche d'un nettoyeur", acceptee: "accepté", a_verifier: "en contrôle", a_reprendre: "à reprendre", validee: "fait et contrôlé" };

/** Calendrier multi-logements : une ligne par logement, une case par jour (séjour, départ, arrivée, blocage, ménage). */
export function PlanningGrid({ plan }: { plan: Plan }) {
  const days = Array.from({ length: plan.days }, (_, i) => addDays(plan.today, i));
  const fill = "hsl(var(--primary) / 0.28)";
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-primary" />Planning des {plan.days} prochains jours</CardTitle>
        <span className="hidden text-xs text-muted-foreground sm:block">Moitié gauche = départ · moitié droite = arrivée · point = ménage</span></CardHeader>
      <div className="overflow-x-auto p-4">
        {!plan.listings.length ? <p className="py-6 text-center text-sm text-muted-foreground">Ajoutez un logement pour voir son planning.</p> : (
          <table className="w-full border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-[140px] bg-card pb-1 pr-3 text-left font-medium text-muted-foreground">Logement</th>
                {days.map((d, i) => (
                  <th key={d} className={`min-w-[26px] px-0 pb-1 text-center font-normal ${i === 0 ? "text-primary" : "text-muted-foreground"}`}>
                    <div className="text-[10px]">{wd(d)}</div><div className={`text-[11px] ${i === 0 ? "font-bold" : ""}`}>{d.slice(8)}</div>
                  </th>))}
              </tr>
            </thead>
            <tbody>
              {plan.listings.map((l) => (
                <tr key={l.id}>
                  <td className="sticky left-0 z-10 max-w-[180px] truncate border-t border-border/60 bg-card py-1.5 pr-3 text-[13px] font-medium text-foreground">{l.name}</td>
                  {days.map((d, i) => {
                    const stays = plan.stays.filter((s) => s.l === l.id);
                    const busy = stays.some((s) => s.in < d && d < s.out), out = stays.some((s) => s.out === d && s.out > s.in), arr = stays.some((s) => s.in === d && s.out > s.in);
                    const blocked = plan.blocks.some((b) => b.l === l.id && b.start <= d && d < b.end);
                    const job = plan.jobs.find((j) => j.l === l.id && j.date === d);
                    const bg = blocked ? "repeating-linear-gradient(45deg, hsl(var(--muted-foreground) / 0.25) 0 3px, transparent 3px 6px)"
                      : busy ? fill : out && arr ? `linear-gradient(90deg, ${fill} 50%, transparent 50%), linear-gradient(90deg, transparent 50%, ${fill} 50%)`
                      : out ? `linear-gradient(90deg, ${fill} 50%, transparent 50%)` : arr ? `linear-gradient(90deg, transparent 50%, ${fill} 50%)` : undefined;
                    const title = [blocked ? "Dates bloquées" : "", busy ? "Séjour" : "", out ? "Départ" : "", arr ? "Arrivée" : "", job ? `Ménage : ${JOB_TXT[job.status] ?? job.status}` : ""].filter(Boolean).join(" · ");
                    return (
                      <td key={d} title={title ? `${l.name} · ${dayFr(d)} · ${title}` : undefined} className={`relative h-8 border-t border-border/60 p-0 ${i === 0 ? "border-x border-x-primary/40" : ""}`} style={bg ? { background: bg } : undefined}>
                        {job && <span className={`absolute bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full ring-2 ring-white ${JOB_DOT[job.status] ?? "bg-slate-400"}`} />}
                      </td>);
                  })}
                </tr>))}
            </tbody>
          </table>
        )}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          {Object.entries(JOB_TXT).map(([k, v]) => <span key={k} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${JOB_DOT[k]}`} />Ménage {v}</span>)}
        </div>
      </div>
    </Card>
  );
}

/** Arrivées et départs du jour et des 7 prochains jours. */
export function AgendaCard({ plan }: { plan: Plan }) {
  const name = (id: string) => plan.listings.find((l) => l.id === id)?.name ?? "Logement";
  const days = Array.from({ length: 8 }, (_, i) => addDays(plan.today, i));
  const rows = days.map((d) => ({ d, out: plan.stays.filter((s) => s.out === d && s.out > s.in), arr: plan.stays.filter((s) => s.in === d && s.out > s.in), jobs: plan.jobs.filter((j) => j.date === d) })).filter((r) => r.out.length || r.arr.length || r.jobs.length);
  return (
    <Card>
      <CardHeader><CardTitle>Arrivées et départs</CardTitle></CardHeader>
      {!rows.length ? <p className="p-6 text-sm text-muted-foreground">Rien de prévu dans les 7 prochains jours.</p> : (
        <ul className="divide-y divide-border/60">
          {rows.map((r) => (
            <li key={r.d} className="px-6 py-3 text-sm">
              <div className="mb-1 font-semibold text-foreground">{r.d === plan.today ? "Aujourd'hui" : dayFr(r.d)}</div>
              <div className="space-y-0.5 text-[13px] text-muted-foreground">
                {r.out.map((s, i) => <div key={`o${i}`} className="flex items-center gap-2"><ArrowUpFromLine className="h-3.5 w-3.5 text-orange-600" />Départ · <span className="text-foreground">{name(s.l)}</span></div>)}
                {r.arr.map((s, i) => <div key={`a${i}`} className="flex items-center gap-2"><ArrowDownToLine className="h-3.5 w-3.5 text-emerald-600" />Arrivée · <span className="text-foreground">{name(s.l)}</span></div>)}
                {r.jobs.map((j) => <div key={j.id} className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${JOB_DOT[j.status] ?? "bg-slate-400"}`} />Ménage · <span className="text-foreground">{j.l ? name(j.l) : "Logement"}</span> · {JOB_TXT[j.status] ?? j.status}</div>)}
              </div>
            </li>))}
        </ul>
      )}
    </Card>
  );
}

/** Ce qui demande une action : ménage sans nettoyeur, reprise, arrivée le jour d'un départ. */
export function AlertsCard({ plan, href }: { plan: Plan; href: (v: string) => string }) {
  const a = plan.alerts;
  const items: { tone: "red" | "orange"; text: string; v: string }[] = [
    ...a.redo.map((x) => ({ tone: "red" as const, text: `${x.listing} : ménage à reprendre (${dayFr(x.date)})`, v: "menages" })),
    ...a.unassigned.map((x) => ({ tone: "orange" as const, text: `${x.listing} : ménage sans nettoyeur ${x.date === plan.today ? "aujourd'hui" : dayFr(x.date)} à ${x.start.slice(0, 5).replace(":", " h ")}`, v: "menages" })),
    ...a.tight.map((x) => ({ tone: "orange" as const, text: `${x.listing} : départ et arrivée le même jour (${dayFr(x.date)}), ménage serré`, v: "calendriers" }))
  ];
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-orange-600" />À traiter</CardTitle>{items.length > 0 && <span className="num rounded-full bg-orange-50 px-2 text-xs font-medium text-orange-700">{items.length}</span>}</CardHeader>
      {!items.length ? <p className="p-6 text-sm font-medium text-emerald-700">Rien d&apos;urgent : tous vos ménages proches ont un nettoyeur. ✔</p> : (
        <ul className="divide-y divide-border/60">{items.slice(0, 8).map((x, i) => (
          <li key={i}><Link href={href(x.v)} className="flex items-center justify-between gap-3 px-6 py-3 text-sm hover:bg-secondary/50"><span className="flex items-center gap-2"><span className={`h-2 w-2 shrink-0 rounded-full ${x.tone === "red" ? "bg-red-600" : "bg-orange-500"}`} />{x.text}</span><span className="shrink-0 text-xs font-medium text-primary">Ouvrir</span></Link></li>))}</ul>
      )}
    </Card>
  );
}

/** Chiffres du mois : ménages faits, coût, durée moyenne, reprises, occupation estimée, coût par logement. */
export function KpiRow({ plan }: { plan: Plan }) {
  const k = plan.kpi;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Ménages faits ce mois" value={k.done_month} sub="faits et contrôlés" icon={CalendarClock} />
        <Stat label="Coût des ménages" value={eur(k.cost_month)} sub="HT, ce mois" tone="violet" />
        <Stat label="Durée moyenne" value={k.avg_minutes != null ? `${k.avg_minutes} min` : "—"} sub="sur place" tone="slate" />
        <Stat label="Reprises" value={k.redo_month} sub="ce mois" tone={k.redo_month ? "red" : "green"} />
        <Stat label="Occupation" value={k.occupancy_pct != null ? `${k.occupancy_pct} %` : "—"} sub={`estimée, ${plan.days} prochains jours`} tone="green" icon={Gauge} />
      </div>
      {k.by_listing.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Coût des ménages par logement (ce mois)</CardTitle></CardHeader>
          <ul className="divide-y divide-border/60">{k.by_listing.map((x) => (<li key={x.listing} className="flex items-center justify-between px-6 py-2.5 text-sm"><span className="font-medium">{x.listing}</span><span className="text-muted-foreground">{x.n} ménage{x.n > 1 ? "s" : ""} · <b className="text-foreground">{eur(x.cost)}</b> HT</span></li>))}</ul>
        </Card>
      )}
    </div>
  );
}
