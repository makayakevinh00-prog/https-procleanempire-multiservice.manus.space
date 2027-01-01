import Link from "next/link";
import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { eur } from "@/lib/cleaner-ui";
import { totalDue, type ClientInvoice } from "@/lib/partner-invoices";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const state = (i: ClientInvoice): [string, "green" | "orange" | "red" | "blue"] => (i.status === "paye" ? ["Payée", "green"] : i.processing ? ["Paiement en cours", "blue"] : i.status === "en_retard" ? ["En retard", "red"] : ["À régler", "orange"]);

/** Factures ProClean du client : ce qui reste à régler, le PDF, et le paiement par carte quand il est ouvert. */
export function InvoicesView({ token, invoices }: { token: string; invoices: ClientInvoice[] | null }) {
  if (!invoices) return <Card><p className="p-6 text-center text-sm text-muted-foreground">Vos factures ne sont pas disponibles pour le moment. Réessayez dans un instant.</p></Card>;
  const due = totalDue(invoices), card = invoices.some((i) => i.pay);
  return (
    <div className="space-y-4">
      <Card>
        <div className="p-5">
          <div className="text-[13px] font-medium text-muted-foreground">Reste à régler</div>
          <div className={`num mt-1 text-[34px] font-extrabold leading-none tracking-tight ${due > 0 ? "text-primary" : "text-[var(--a-ok)]"}`}>{eur(due)}</div>
          <p className="mt-2 text-[14px] text-muted-foreground">{due <= 0 ? "Vous êtes à jour. Merci." : card ? "Réglez par carte ci-dessous, ou par virement avec les coordonnées indiquées sur la facture." : "Réglez par virement, avec les coordonnées indiquées sur la facture."}</p>
        </div>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-4 w-4 text-primary" />Mes factures ({invoices.length})</CardTitle></CardHeader>
        {!invoices.length ? <p className="p-6 text-center text-sm text-muted-foreground">Aucune facture pour l&apos;instant. Elles apparaissent ici dès leur envoi.</p> : (
          <ul className="divide-y divide-border/60">{invoices.map((i) => { const [label, tone] = state(i), partial = i.status !== "paye" && i.remaining < i.total_ttc; return (
            <li key={i.id} className="space-y-3 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1"><div className="text-[16px] font-bold">{i.number}</div><div className="text-[13px] text-muted-foreground">{i.subject ? `${i.subject} · ` : ""}{day(i.issue_date)}</div>
                  {i.status !== "paye" && i.due_date && <div className="text-[13px] text-muted-foreground">À régler avant le {day(i.due_date)}</div>}</div>
                <div className="shrink-0 text-right"><div className="num text-[18px] font-extrabold">{eur(i.total_ttc)}</div>{partial && <div className="text-[12px] text-muted-foreground">reste {eur(i.remaining)}</div>}<div className="mt-1"><Badge tone={tone}>{label}</Badge></div></div>
              </div>
              <div className="flex gap-2">
                <a href={`/api/partenaire/facture/${token}/${i.id}`} target="_blank" rel="noreferrer" className="flex h-11 flex-1 items-center justify-center rounded-xl border border-primary text-[14px] font-bold text-primary">Voir le PDF</a>
                {i.pay && <a href={i.pay} className="flex h-11 flex-1 items-center justify-center rounded-xl bg-primary text-[14px] font-bold text-primary-foreground">Payer {eur(i.remaining)}</a>}
              </div>
            </li>); })}</ul>
        )}
      </Card>
      <p className="px-2 text-center text-[13px] text-muted-foreground">Une question sur une facture ? <Link href="mailto:contact@procleanempire.com" className="font-bold text-primary">Écrivez-nous</Link></p>
    </div>
  );
}
