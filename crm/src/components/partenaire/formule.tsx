import { PLANS } from "@/lib/plans";

const eur = (n: number) => `${n.toLocaleString("fr-FR")} €`;
/** Choix de la formule : chaque mois, ou l'année réglée en une fois. Les prix viennent de la même source que le contrôle fait avant le paiement. */
export function PlanChoice({ essai }: { essai?: boolean }) {
  const ligne = (v: string, titre: string, prix: string, detail: string, on?: boolean) => (
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-300 p-4 has-[:checked]:border-[#004aad] has-[:checked]:bg-[#eaf0fa]">
      <input type="radio" name="formule" value={v} defaultChecked={on} className="h-5 w-5 accent-[#004aad]" />
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold">{titre}</span><span className="block text-[13px] opacity-70">{detail}</span></span>
      <span className="shrink-0 text-[17px] font-extrabold">{prix}</span>
    </label>
  );
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[14px] font-bold">{essai ? "Votre formule, après 1 mois d'essai gratuit" : "Votre formule"}</legend>
      {ligne("mensuel", "Chaque mois", eur(PLANS.mensuel.euros), "TTC par mois", true)}
      {ligne("annuel", "L'année en une fois", eur(PLANS.annuel.euros), "TTC par an, un seul paiement")}
    </fieldset>
  );
}
