import { Star } from "lucide-react";
import { MONTH_STARS, stars, WEEK_STARS } from "@/lib/etoiles";

/** Récompenses du nettoyeur : des étoiles selon le nombre de ménages faits dans la semaine et dans le mois. */
export function Rewards({ week, month }: { week: number; month: number }) {
  return (
    <section aria-label="Mes étoiles" className="fx-in mb-5 space-y-4 rounded-3xl bg-[var(--a-card)] p-5">
      <h2 className="text-[20px] font-extrabold">Mes étoiles</h2>
      {([["Cette semaine", week, WEEK_STARS], ["Ce mois-ci", month, MONTH_STARS]] as [string, number, number[]][]).map(([title, n, tiers]) => { const s = stars(n, tiers); return (
        <div key={title}>
          <div className="flex items-center justify-between gap-2"><b className="text-[16px]">{title}</b><span className="flex gap-1" role="img" aria-label={`${s.won} étoile${s.won > 1 ? "s" : ""} sur ${tiers.length}`}>{tiers.map((t, i) => <Star key={t} className={`h-6 w-6 ${i < s.won ? "text-[#f0a31c]" : "text-[#c5cede]"}`} fill={i < s.won ? "#f0a31c" : "none"} />)}</span></div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--a-soft)]" role="progressbar" aria-label={title} aria-valuenow={s.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: "linear-gradient(90deg,#004aad,#5b9bff)" }} /></div>
          <p className="mt-2 text-[14px] font-semibold text-[var(--a-mute)]">{s.text}</p>
        </div>); })}
      <p className="text-[13px] text-[var(--a-mute)]">Les étoiles saluent votre régularité. Elles ne changent pas votre paie.</p>
    </section>
  );
}
