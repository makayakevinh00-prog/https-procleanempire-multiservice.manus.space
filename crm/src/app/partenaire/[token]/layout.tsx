import { Suspense } from "react";
import { isToken } from "@/lib/agent";
import { AboError } from "@/components/partenaire/abo-error";
import { PlanChoice } from "@/components/partenaire/formule";
import { partnerBilling, trialDays } from "@/lib/partner-billing";
import {
  partnerCheckoutAction,
  partnerPortalAction,
} from "@/app/actions/nettoyeur";

export const dynamic = "force-dynamic";

const dayFr = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("fr-FR", {
        timeZone: "Europe/Paris",
        day: "numeric",
        month: "long",
      })
    : "";

/**
 * Barrière d'abonnement de l'espace conciergerie / propriétaire. Sans abonnement valide, une page explique et mène au paiement ;
 * en cas d'incident technique (base pas encore à jour, par exemple), l'espace reste ouvert : on ne coupe jamais un client à cause d'une panne.
 */
export default async function PartnerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { token: string };
}) {
  if (!isToken(params.token)) return <>{children}</>;
  const b = await partnerBilling(params.token).catch(() => null);
  if (!b) return <>{children}</>;
  if (b.can_use) {
    return (
      <>
        {b.status === "essai" && (
          <div
            role="status"
            className="bg-emerald-50 px-4 py-2 text-center text-sm text-emerald-900"
          >
            Essai gratuit jusqu&apos;au {dayFr(b.trial_ends_at)}.{" "}
            {b.has_customer ? (
              <>
                Premier prélèvement à la fin de l&apos;essai, sauf si vous résiliez avant.{" "}
                <form action={partnerPortalAction.bind(null, params.token)} className="inline">
                  <button className="font-semibold underline underline-offset-2">Gérer mon abonnement</button>
                </form>
              </>
            ) : (
              <details className="inline-block max-w-md align-top">
                <summary className="cursor-pointer font-semibold underline underline-offset-2">Enregistrer ma carte pour continuer ensuite</summary>
                <form action={partnerCheckoutAction.bind(null, params.token)} className="mt-3 space-y-3 rounded-2xl bg-white p-4 text-left text-slate-900">
                  <PlanChoice />
                  <p className="text-[13px] text-slate-600">Rien n&apos;est prélevé avant la fin de l&apos;essai.</p>
                  <button className="h-12 w-full rounded-2xl bg-slate-900 text-base font-bold text-white">Enregistrer ma carte</button>
                </form>
              </details>
            )}
          </div>
        )}
        {children}
      </>
    );
  }

  const failed = b.status === "impaye",
    fini = b.status === "essai",
    ended = b.status === "annule" || fini,
    debut = dayFr(new Date(Date.now() + trialDays(b) * 86_400_000).toISOString());
  const title = failed
    ? "Votre dernier paiement a échoué"
    : fini
      ? "Votre mois d'essai est terminé"
      : ended
        ? "Votre abonnement est terminé"
        : "Activez votre mois d'essai";
  const text = failed
    ? "Mettez à jour votre carte bancaire pour retrouver votre espace. Vos données sont conservées."
    : ended
      ? "Choisissez votre formule pour retrouver votre espace. Vos données sont conservées."
      : "Gérez vos logements et leurs ménages, avec votre entreprise de ménage ou un indépendant. Vous enregistrez votre carte maintenant, rien n'est prélevé pendant l'essai.";
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center gap-5 px-5 py-10">
      <div className="rounded-3xl border bg-white p-7 shadow-sm">
        <p className="text-sm font-semibold text-slate-500">{b.name}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
          {text}
        </p>
        <Suspense fallback={null}>
          <AboError />
        </Suspense>
        {failed && b.has_customer ? (
          <form
            action={partnerPortalAction.bind(null, params.token)}
            className="mt-5"
          >
            <button className="h-12 w-full rounded-2xl bg-slate-900 text-base font-bold text-white">
              Mettre à jour mon paiement
            </button>
          </form>
        ) : (
          <form
            action={partnerCheckoutAction.bind(null, params.token)}
            className="mt-5 space-y-4"
          >
            <PlanChoice />
            <button className="h-12 w-full rounded-2xl bg-slate-900 text-base font-bold text-white">
              {fini ? "Continuer" : ended ? "Reprendre mon abonnement" : "Activer mon mois d'essai"}
            </button>
          </form>
        )}
        <ul className="mt-5 space-y-1.5 text-sm text-slate-600">
          {!ended && !failed && <li>✓ Aujourd&apos;hui : 0 €. Premier prélèvement le {debut}.</li>}
          <li>✓ Paiement sécurisé par Stripe</li>
          <li>✓ Renouvellement automatique, résiliable à tout moment</li>
        </ul>
      </div>
    </main>
  );
}
