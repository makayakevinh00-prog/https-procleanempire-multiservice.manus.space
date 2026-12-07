import type { Metadata } from "next";
import { agentClient, agentMessage, isToken, type CleanerJob, type CleanerOverview } from "@/lib/agent";
import { cleanerZoneAction } from "@/app/actions/nettoyeur";
import { dayFr, eur, slot } from "@/lib/cleaner-ui";
import { AgentHeader } from "@/components/agent/header";
import { Gate } from "@/components/agent/gate";
import { LiveRefresh } from "@/components/nettoyeur/live";
import { TrainingBanner } from "@/components/nettoyeur/training-banner";
import { JobRequest } from "@/components/nettoyeur/job-request";
import { OnlineSwitch } from "@/components/nettoyeur/home";
import { CityMap, type CityZone } from "@/components/nettoyeur/city-map";
import { DayTabs } from "@/components/nettoyeur/day-tabs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Demandes — ProClean", robots: { index: false, follow: false }, referrer: "no-referrer" };


/** Demandes. Hors ligne : aucune mission, seulement la carte des villes où il y a de la demande. En ligne : les ménages proches, par onglet (aujourd'hui, demain, plus tard). */
export default async function CleanerRequests({ params, searchParams }: { params: { token: string }; searchParams: { ok?: string; error?: string } }) {
  const token = params.token;
  if (!isToken(token)) return <Gate text="Ce lien n'est pas valide." />;
  const c = agentClient();
  const [ov, jobsRes, zonesRes, pushRes] = await Promise.all([c.rpc("cleaner_overview", { p_token: token }), c.rpc("cleaner_open_jobs", { p_token: token }), c.rpc("cleaner_zones", { p_token: token }), c.rpc("cleaner_push_status", { p_token: token })]);
  if (ov.error) return <Gate text={agentMessage(ov.error.message)} back={{ href: "/connexion", label: "Me connecter" }} />;
  if (jobsRes.error) return <Gate text={agentMessage(jobsRes.error.message)} />;
  const o = ov.data as CleanerOverview, zones = (zonesRes.data ?? []) as CityZone[];
  // Hors ligne : aucune mission visible (même si le serveur en renvoie encore).
  const jobs = o.online ? (jobsRes.data as { jobs: CleanerJob[] }).jobs : [];
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const tomorrow = new Date(`${today}T12:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tmr = tomorrow.toISOString().slice(0, 10);
  const groups = [
    { key: "today", label: "Aujourd'hui", jobs: jobs.filter((j) => j.date <= today) },
    { key: "tomorrow", label: "Demain", jobs: jobs.filter((j) => j.date === tmr) },
    { key: "later", label: "Plus tard", jobs: jobs.filter((j) => j.date > tmr) }
  ];
  const lbl = "mb-2 px-1 text-[13px] font-extrabold uppercase tracking-wider text-[var(--a-mute)]";
  return (
    <>
      <AgentHeader token={token} base="nettoyeur" name={o.name} title="Demandes" sub={o.online ? `${o.has_location ? `Dans un rayon de ${o.radius_km} km` : `Département ${o.departments.join(", ")}`} · créneau ${slot(o.window_start, o.window_end)}` : "Vous êtes hors ligne"} right={<LiveRefresh ids={jobs.map((j) => j.id)} />} />
      <TrainingBanner token={token} />
      {searchParams.error && <div role="alert" className="mb-3 rounded-2xl bg-[var(--a-badbg)] p-3 text-sm font-semibold text-[var(--a-bad)]">{searchParams.error}</div>}
      {searchParams.ok && <div role="status" className="mb-3 rounded-2xl bg-[var(--a-okbg)] p-3 text-sm font-semibold text-[var(--a-ok)]">{searchParams.ok}</div>}

      <OnlineSwitch token={token} online={o.online} hasPush={pushRes.data === true} />

      {o.online ? (
        <>
          {jobs.length > 0 && (
            <section className="fx-hero fx-in my-4 rounded-[28px] p-5 text-white shadow-[0_20px_40px_-20px_rgba(30,58,110,0.75)]">
              <p className="text-[12px] font-extrabold uppercase tracking-wider text-white/75">Disponible près de vous</p>
              <p className="num mt-1 text-[40px] font-extrabold leading-none">{eur(jobs.reduce((n, j) => n + Number(j.amount), 0))}</p>
              <p className="mt-1 text-[15px] font-semibold text-white/85">{jobs.length} ménage{jobs.length > 1 ? "s" : ""} à saisir · le premier qui accepte le garde</p>
            </section>
          )}
          {!jobs.length && <p className="my-4 rounded-3xl bg-[var(--a-card)] p-6 text-center text-[16px] text-[var(--a-mute)]">Aucun ménage pour le moment. Restez en ligne : dès qu&apos;un voyageur réserve près de vous, la demande apparaît ici et sur votre téléphone.</p>}
          {jobs.length > 0 && (
            <div className="mt-4">
              <DayTabs tabs={groups.map((g) => ({ key: g.key, label: g.label, count: g.jobs.length, content: g.jobs.length ? <div className="space-y-3">{g.jobs.map((j) => <JobRequest key={j.id} token={token} j={j} showDay={g.key === "later"} />)}</div> : <p className="rounded-3xl bg-[var(--a-card)] p-5 text-center text-[15px] text-[var(--a-mute)]">Rien pour {g.label === "Plus tard" ? "plus tard" : g.label.toLowerCase()}.</p> }))} />
            </div>
          )}
        </>
      ) : (
        <>
          <p className="my-4 rounded-3xl bg-[var(--a-card)] p-5 text-[15px] text-[var(--a-mute)]">Hors ligne, aucun ménage n&apos;est affiché. Choisissez une ville où il y a de la demande, ou mettez-vous en ligne pour voir les ménages proches de vous.</p>
          <h2 className={lbl}>Villes avec le plus de demande</h2>
          <CityMap token={token} zones={zones} />
        </>
      )}
      <p className="px-2 pt-4 text-center text-xs text-[var(--a-mute)]">L&apos;adresse exacte et les consignes s&apos;affichent après acceptation.</p>
    </>
  );
}
