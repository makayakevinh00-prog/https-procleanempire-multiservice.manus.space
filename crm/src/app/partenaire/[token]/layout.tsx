import { isToken } from "@/lib/agent";
import { partnerBilling } from "@/lib/partner-billing";
import {
  partnerCheckoutAction,
  partnerPortalAction,
} from "@/app/actions/partner-billing";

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
  searchParams,
}: {
  children: React.ReactNode;
  params: { token: string };
  searchParams?: { abo_error?: string };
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
            Essai gratuit en cours jusqu&apos;au {dayFr(b.trial_ends_at)}. Ensuite 99
            € TTC par mois, résiliable à tout moment.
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
      : "Démarrez votre essai gratuit de 7 jours";
  const text = failed
    ? "Mettez à jour votre carte bancaire pour retrouver votre espace. Vos données sont conservées."
    : ended
      ? "Reprenez votre abonnement pour retrouver votre espace. Vos données sont conservées."
      : "Puis 99 € TTC par mois, résiliable à tout moment. Une carte bancaire est demandée pour démarrer : rien n'est prélevé avant la fin des 7 jours.";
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
        {searchParams?.abo_error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800"
          >
            {searchParams.abo_error}
          </p>
        )}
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
            className="mt-5"
          >
            <button className="h-12 w-full rounded-2xl bg-slate-900 text-base font-bold text-white">
              {ended ? "Reprendre mon abonnement" : "Démarrer l'essai gratuit"}
            </button>
          </form>
        )}
        <ul className="mt-5 space-y-1.5 text-sm text-slate-600">
          <li>✓ 7 jours gratuits, puis 99 € TTC par mois</li>
          <li>✓ Paiement sécurisé par Stripe</li>
          <li>✓ Résiliation en un clic</li>
        </ul>
      </div>
    </main>
  );
}
