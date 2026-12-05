import { MapPin, Clock, Star } from "lucide-react";
import type { CleanerJob } from "@/lib/agent";
import { AcceptButton } from "@/components/nettoyeur/accept-button";
import { dayFr, eur, slot } from "@/lib/cleaner-ui";
import { RequestCard, ReservedCountdown } from "@/components/nettoyeur/live";

/** Fiche détail avant d'accepter : durée, pièces, tâches, draps. (Pas d'adresse : elle s'affiche après acceptation.) */
function JobDetail({ j }: { j: CleanerJob }) {
  const dur = j.est_minutes ? `environ ${j.est_minutes >= 60 ? `${Math.floor(j.est_minutes / 60)} h${j.est_minutes % 60 ? ` ${String(j.est_minutes % 60).padStart(2, "0")}` : ""}` : `${j.est_minutes} min`}` : j.hours ? `environ ${j.hours} h` : null;
  const rooms = j.rooms ?? [], tasks = j.tasks ?? [];
  return (
    <details className="group rounded-2xl bg-[var(--a-bg)] text-[14px]">
      <summary className="flex h-11 cursor-pointer list-none items-center justify-between px-3 font-extrabold text-[var(--a-pri)]">Voir le détail<span className="text-[var(--a-mute)] group-open:rotate-180">▾</span></summary>
      <div className="space-y-2 px-3 pb-3">
        <p><b>Durée prévue :</b> {dur ?? "non précisée"}</p>
        <p><b>Pièces :</b> {rooms.length ? rooms.join(", ") : "non précisées"}</p>
        <p><b>Draps :</b> {j.linen_prime ? `si vous les lavez vous-même, ${eur(j.linen_prime)} s'ajoutent à votre paie.` : "à gérer selon les consignes après acceptation."}</p>
        {tasks.length > 0 && <div><b>À faire :</b><ul className="mt-1 list-disc space-y-0.5 pl-5">{tasks.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
        <p className="text-[12px] text-[var(--a-mute)]">L&apos;adresse exacte et les codes d&apos;accès s&apos;affichent après acceptation.</p>
      </div>
    </details>
  );
}

/** Une demande de ménage : lieu, distance, créneau, gain, « J'accepte » ou « Passer ». */
export function JobRequest({ token, j, showDay, from = "de chez vous", radius }: { token: string; j: CleanerJob; showDay?: boolean; from?: string; radius?: number }) {
  return (
    <RequestCard id={j.id} accept={<AcceptButton token={token} jobId={j.id} />}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[18px] font-extrabold leading-snug">{j.title}</div>
          {showDay && <div className="text-[14px] font-bold text-[var(--a-pri)]">{dayFr(j.date)}</div>}
          <div className="mt-0.5 flex items-center gap-1.5 text-[14px] text-[var(--a-mute)]"><MapPin className="h-4 w-4" />{j.city} {j.postal_code}{j.distance_km != null ? ` · à ${String(j.distance_km).replace(".", ",")} km ${from}` : ""}</div>
          <div className="flex items-center gap-1.5 text-[14px] text-[var(--a-mute)]"><Clock className="h-4 w-4" />{slot(j.window_start, j.window_end)}{j.hours ? ` · environ ${j.hours} h` : ""}</div>
        </div>
        <div className="shrink-0 whitespace-nowrap text-right"><div className="num text-[26px] font-extrabold leading-none text-[var(--a-ok)]">{eur(j.amount)}</div><div className="text-[12px] text-[var(--a-mute)]">pour vous</div></div>
      </div>
      <JobDetail j={j} />
      {j.reserved_until && j.reserved_for ? <ReservedCountdown until={j.reserved_until} count={j.reserved_for} /> : null}
      {j.rank === 1 && j.distance_km != null && (radius == null || j.distance_km <= radius) && <div className="inline-flex rounded-full bg-[var(--a-okbg)] px-2.5 py-1 text-xs font-extrabold text-[var(--a-ok)]">Vous êtes le mieux placé</div>}
      {j.favorite && <div className="inline-flex items-center gap-1 rounded-full bg-[var(--a-warnbg)] px-2.5 py-1 text-xs font-extrabold text-[var(--a-warn)]"><Star className="h-3.5 w-3.5" />Le propriétaire vous a choisi comme favori</div>}
    </RequestCard>
  );
}
