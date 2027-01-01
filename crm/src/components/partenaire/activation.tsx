import { partnerTrialAction } from "@/app/actions/nettoyeur";
import { agentClient } from "@/lib/agent";

/**
 * Espace sans essai ni abonnement, ouvert dans l'application iPhone : on y active son mois gratuit, sans carte.
 * Ni prix ni lien de paiement ici (règle d'Apple) : la carte s'enregistre sur le site. Sur le site, la page d'abonnement passe avant cet écran.
 */
export async function Activation({ token, error }: { token: string; error?: string }) {
  const { data } = await agentClient().rpc("partner_billing", { p_secret: token });
  const b = data as { name: string; status: string; trial_ends_at: string | null; has_customer: boolean } | null;
  const neuf = b?.status === "aucun" && !b.trial_ends_at && !b.has_customer;
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-5 text-center">
      {b?.name && <p className="text-[15px] font-bold text-[var(--a-mute)]">{b.name}</p>}
      <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{neuf ? "Votre espace est prêt" : "Votre espace est en pause"}</h1>
      <p className="max-w-xs text-[16px] text-[var(--a-mute)]">{neuf ? "Activez votre mois d'essai : vos logements, leurs ménages et votre équipe, sans carte bancaire." : "Vos données sont conservées. Pour le rouvrir, écrivez-nous à contact@procleanempire.com."}</p>
      {error && <p role="alert" className="w-full max-w-xs rounded-2xl bg-[var(--a-badbg)] p-3 text-sm font-semibold text-[var(--a-bad)]">{error}</p>}
      {neuf && (
        <form action={partnerTrialAction.bind(null, token)} className="w-full max-w-xs">
          <button className="h-14 w-full rounded-2xl bg-[var(--a-pri)] text-lg font-extrabold text-white">Activer mon mois d&apos;essai</button>
        </form>
      )}
    </main>
  );
}
