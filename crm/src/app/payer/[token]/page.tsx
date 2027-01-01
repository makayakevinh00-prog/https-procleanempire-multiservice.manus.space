import { createAdmin } from "@/lib/supabase/server";
import { readPayToken } from "@/lib/pay-link";
import { onlinePaymentEnabled, payState, remainingDue } from "@/lib/online-payment";
import { payInvoiceAction } from "@/app/actions/payer";
import { PayButton } from "@/components/payer/pay-button";
import { formatDate, formatEUR } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Régler une facture — ProClean Empire", robots: { index: false }, referrer: "no-referrer" as const };

/** Page publique ouverte par le client depuis le lien de sa facture. Elle montre le strict nécessaire : numéro, échéance, montant. */
export default async function PayPage({ params, searchParams }: { params: { token: string }; searchParams: { retour?: string; erreur?: string } }) {
  const id = readPayToken(params.token, process.env.AUTOMATION_SECRET ?? "");
  const sb = id ? createAdmin() : null;
  const inv = sb ? ((await sb.from("invoices").select("number, status, total_ttc, paid_amount, due_date, sepa_status").eq("id", id!).maybeSingle()).data as any) : null;
  const enabled = sb && inv ? await onlinePaymentEnabled(sb) : false;
  let state = inv ? payState(inv) : "indisponible";
  if (state === "a_payer" && !enabled) state = "indisponible";
  if (state === "a_payer" && searchParams.retour) state = "en_cours";

  const title = { a_payer: "Régler votre facture", payee: "Merci, votre facture est réglée.", en_cours: "Merci, votre paiement est en cours de confirmation.", indisponible: "Ce lien ne permet pas de payer." }[state];
  const text = {
    a_payer: null,
    payee: `La facture ${inv?.number} est soldée. Vous n'avez plus rien à faire.`,
    en_cours: "Une carte est confirmée en quelques instants, un prélèvement en quelques jours. Ne payez pas une seconde fois.",
    indisponible: "La facture a peut-être été annulée, ou le paiement en ligne n'est pas ouvert. Vous pouvez la régler par virement, avec les coordonnées indiquées dessus."
  }[state];
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f0f4fc] p-5">
      <div className="w-full max-w-md rounded-[28px] border border-[#dbe6fc] bg-white p-7 sm:p-8">
        <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-[#1e3a6e]">ProClean Empire</p>
        <h1 className="mt-4 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-[#101828]">{title}</h1>
        {searchParams.erreur && state === "a_payer" && <p role="alert" className="mt-4 rounded-xl bg-[#fdeeec] p-3 text-[15px] text-[#8f2a20]">La page de paiement n&apos;a pas pu s&apos;ouvrir. Rien n&apos;a été débité. Réessayez dans un instant.</p>}
        {text && <p className="mt-4 text-[16px] leading-relaxed text-[#475467]">{text}</p>}
        {state === "a_payer" && (
          <>
            <dl className="mt-6 divide-y divide-[#e6ecf8] border-y border-[#e6ecf8] text-[15px]">
              <div className="flex justify-between gap-4 py-3"><dt className="text-[#475467]">Facture</dt><dd className="font-semibold text-[#101828]">{inv.number}</dd></div>
              {inv.due_date && <div className="flex justify-between gap-4 py-3"><dt className="text-[#475467]">À régler avant le</dt><dd className="font-semibold text-[#101828]">{formatDate(inv.due_date)}</dd></div>}
              {Number(inv.paid_amount) > 0 && <div className="flex justify-between gap-4 py-3"><dt className="text-[#475467]">Déjà réglé</dt><dd className="font-semibold text-[#101828]">{formatEUR(inv.paid_amount)}</dd></div>}
              <div className="flex items-baseline justify-between gap-4 py-4"><dt className="text-[#475467]">Montant à payer</dt><dd className="text-[28px] font-extrabold tabular-nums tracking-[-0.02em] text-[#101828]">{formatEUR(remainingDue(inv))}</dd></div>
            </dl>
            <form action={payInvoiceAction.bind(null, params.token)} className="mt-6"><PayButton label={`Payer ${formatEUR(remainingDue(inv))}`} /></form>
            <p className="mt-4 text-[14px] leading-relaxed text-[#667085]">Le paiement se fait sur la page sécurisée de Stripe. ProClean Empire ne voit jamais votre numéro de carte.</p>
          </>
        )}
        {state === "en_cours" && searchParams.retour && <a href={`/payer/${params.token}`} className="mt-6 flex h-12 items-center justify-center rounded-full border border-[#c9d7f3] text-[16px] font-semibold text-[#1e3a6e]">Actualiser</a>}
        <p className="mt-6 text-[14px] text-[#667085]">Une question ? <a className="underline" href="mailto:contact@procleanempire.com">contact@procleanempire.com</a></p>
      </div>
    </main>
  );
}
