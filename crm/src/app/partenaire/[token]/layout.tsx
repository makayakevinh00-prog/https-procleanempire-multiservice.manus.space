import { Suspense } from "react";
import { isToken } from "@/lib/agent";
import { AboError } from "@/components/partenaire/abo-error";
import { PlanChoice } from "@/components/partenaire/formule";
import { partnerBilling } from "@/lib/partner-billing";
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
            Essai gratuit en cours jusqu&apos;au {dayFr(b.trial_ends_at)}.
            Ensuite, la formule choisie démarre, sauf si vous résiliez avant.{" "}
            {b.has_customer && (
              <form
                action={partnerPortalAction.bind(null, params.token)}
                className="inline"
              >
                <button className="font-semibold underline underline-offset-2">
                  Gérer mon abonnement
                </button>
              </form>
            )}
          </div>
        )}
        {children}
      </>
    );
  }

  const failed = b.status === "impaye",
    ended = b.status === "annule";
  const title = failed
    ? "Votre dernier paiement a échoué"
    : ended
      ? "Votre abonnement est terminé"
      : "Votre premier mois est offert";
  const text = failed
    ? "Mettez à jour votre carte bancaire pour retrouver votre espace. Vos données sont conservées."
    : ended
      ? "Reprenez votre abonnement pour retrouver votre espace. Vos données sont conservées."
      : "Gérez vos logements et leurs ménages, avec votre entreprise de ménage ou un indépendant. Une carte bancaire est demandée pour démarrer : rien n'est prélevé pendant le mois d'essai.";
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
              {ended ? "Reprendre mon abonnement" : "Démarrer l'essai gratuit"}
            </button>
          </form>
        )}
        <ul className="mt-5 space-y-1.5 text-sm text-slate-600">
          {!ended && !failed && <li>✓ 1 mois gratuit, puis la formule choisie</li>}
          <li>✓ Paiement sécurisé par Stripe</li>
          <li>✓ Renouvellement automatique, résiliable à tout moment</li>
        </ul>
      </div>
    </main>
  );
}
