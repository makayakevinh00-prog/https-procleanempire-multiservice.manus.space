import { PLANS, prix, REMISE_ANNUELLE, SANS_REMISE } from "@/lib/plans";

/** Choix de la formule : chaque mois, ou l'année réglée en une fois avec sa remise. Les prix viennent de la même source que le contrôle fait avant le paiement. */
export function PlanChoice() {
  const ligne = (v: string, titre: React.ReactNode, montant: string, detail: string, on?: boolean) => (
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-300 p-4 has-[:checked]:border-[#004aad] has-[:checked]:bg-[#eaf0fa]">
      <input type="radio" name="formule" value={v} defaultChecked={on} className="h-5 w-5 accent-[#004aad]" />
      <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">{titre}</span><span className="block text-[13px] opacity-70">{detail}</span></span>
      <span className="shrink-0 whitespace-nowrap text-[17px] font-extrabold">{montant}</span>
    </label>
  );
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[14px] font-bold">Votre formule</legend>
      {ligne("mensuel", "Chaque mois", prix(PLANS.mensuel.euros), "TTC par mois", true)}
      {ligne("annuel", <>L&apos;année en une fois <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900">−{REMISE_ANNUELLE} %</span></>, prix(PLANS.annuel.euros), `TTC par an, au lieu de ${prix(SANS_REMISE)}`)}
    </fieldset>
  );
}
