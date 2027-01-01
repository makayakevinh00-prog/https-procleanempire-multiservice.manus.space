import { CalendarClock } from "lucide-react";
import { addDays, JOB_DOT, JOB_TXT, type Plan } from "@/components/partenaire/planning";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { dayFr } from "@/lib/cleaner-ui";

const WD = ["D", "L", "M", "M", "J", "V", "S"];
const wd = (iso: string) => WD[new Date(`${iso}T12:00:00Z`).getUTCDay()]!;

/** Calendrier multi-logements : une ligne par logement, une case par jour (séjour, départ, arrivée, blocage, ménage). L'application iPhone a la sienne (native/src/pont/planning-grid.tsx). */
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
