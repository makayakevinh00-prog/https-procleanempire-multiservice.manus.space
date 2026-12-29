import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSettings, num } from "@/lib/data";
import { isLargeAmount } from "@/lib/domain/billing";
import { PageHeader } from "@/components/crm/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { ClientName, ReservedBanner } from "@/components/crm/client-name";
import { ConfirmAction } from "@/components/crm/confirm-action";
import { convertQuoteAction, createContractFromQuoteAction, deleteQuoteAction, followupQuoteNowAction, sendQuoteEmailAction, setQuoteStatusAction } from "@/app/actions/quotes";
import { Field, Input } from "@/components/ui/form";
import { formatDate, formatEUR, cn } from "@/lib/utils";

export default async function QuotePage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data: q } = await supabase.from("quotes")
    .select("*, clients(id, name, email, is_reserved, reserved_reason), quote_lines(*), invoices:invoice_id(id, number, status)").eq("id", params.id).maybeSingle();
  if (!q) notFound();
  const settings = await getSettings(supabase);
  const { data: sigs } = await supabase.from("signature_requests").select("id, status, signer_email, signer_name, signed_at, created_at").eq("quote_id", q.id).order("created_at", { ascending: false }).limit(5);
  const { data: mails } = await supabase.from("email_log").select("id, sent_at, kind, to_email, ok, error").eq("entity", "quote").eq("entity_id", q.id).order("sent_at", { ascending: false }).limit(10);
  const c = q.clients;
  const lines = [...q.quote_lines].sort((a: any, b: any) => a.position - b.position);
  const large = isLargeAmount(num(q.total_ht), settings);
  const linked = q.invoices as { id: string; number: string | null; status: string } | null;
  const alreadyInvoiced = !!linked && linked.status !== "annule";
  // Un devis accepté est figé ; signé, il ne se rouvre ni ne se supprime (garanti par la base).
  const signed = q.status === "accepte" && !!(sigs as any[] | null)?.some((x) => x.status === "signe");
  const reservedName = c.is_reserved ? c.name : null;
  const largeAmount = large ? { totalHt: formatEUR(q.total_ht), threshold: formatEUR(settings.large_amount_threshold_ht) } : null;

  const statusBtn = (status: "envoye" | "accepte" | "refuse" | "brouillon", label: string, variant: "outline" | "default" | "destructive" = "outline") => (
    <ConfirmAction action={setQuoteStatusAction.bind(null, q.id, status)} label={label} variant={variant} size="sm"
      title={`${label} ?`} confirmLabel="Confirmer" reservedName={reservedName} />
  );

  return (
    <>
      <PageHeader title={q.number} subtitle={q.subject ?? undefined}
        actions={<>
          <a href={`/api/devis/${q.id}/pdf`} className={cn(buttonVariants({ variant: "outline" }))}><Download className="h-4 w-4" /> PDF</a>
          {!alreadyInvoiced && q.status !== "accepte" && <Link href={`/devis/${q.id}/edit`} className={cn(buttonVariants({ variant: "outline" }))}><Pencil className="h-4 w-4" /> Modifier</Link>}
        </>} />
      {c.is_reserved && <ReservedBanner name={c.name} reason={c.reserved_reason} />}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Prestations</CardTitle><StatusBadge status={q.status} /></CardHeader>
          <Table>
            <thead><tr><Th>Désignation</Th><Th className="text-right">Qté</Th><Th className="text-right">PU HT</Th><Th className="text-right">TVA</Th><Th className="text-right">Total HT</Th></tr></thead>
            <tbody>{lines.map((l: any) => (
              <Tr key={l.id}><Td>{l.description}</Td><Td className="text-right">{num(l.quantity)}</Td><Td className="text-right">{formatEUR(l.unit_price_ht)}</Td>
                <Td className="text-right">{num(l.vat_rate)} %</Td><Td className="text-right">{formatEUR(num(l.quantity) * num(l.unit_price_ht))}</Td></Tr>
            ))}</tbody>
          </Table>
          <dl className="ml-auto w-full max-w-xs space-y-1 p-5 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Total HT</dt><dd>{formatEUR(q.total_ht)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">TVA</dt><dd>{formatEUR(q.total_vat)}</dd></div>
            <div className="flex justify-between border-t pt-1 text-base font-bold"><dt>Total TTC</dt><dd>{formatEUR(q.total_ttc)}</dd></div>
          </dl>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div><ClientName id={c.id} name={c.name} reserved={c.is_reserved} /></div>
              <div>Date : {formatDate(q.issue_date)}</div>
              <div>Valable jusqu&apos;au : {formatDate(q.valid_until)}</div>
              {q.notes && <p className="whitespace-pre-wrap rounded-md bg-muted p-3">{q.notes}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Actions</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {!alreadyInvoiced && q.status !== "refuse" && (
                <ConfirmAction action={sendQuoteEmailAction.bind(null, q.id)} label="✉️ Envoyer par e-mail" className="w-full"
                  title={`Envoyer le devis ${q.number} ?`} description="Le PDF est joint au message. Le devis passe en « envoyé »."
                  confirmLabel="Envoyer" reservedName={reservedName} largeAmount={largeAmount}
                  extra={<Field label="Destinataire"><Input name="to" type="email" required defaultValue={c.email ?? ""} placeholder="client@exemple.fr" /></Field>} />
              )}
              {q.status === "envoye" && c.email && (
                <ConfirmAction action={followupQuoteNowAction.bind(null, q.id)} label="🔔 Relancer maintenant" variant="outline" className="w-full"
                  title={`Relancer ${c.email} ?`} description={`Relance n°${(q.followup_count ?? 0) + 1} du devis ${q.number} par e-mail.`} confirmLabel="Envoyer la relance" reservedName={reservedName} />
              )}
              <div className="flex flex-wrap gap-2">
                {q.status === "brouillon" && statusBtn("envoye", "Marquer envoyé (sans e-mail)")}
                {["brouillon", "envoye"].includes(q.status) && statusBtn("accepte", "Marquer accepté")}
                {["brouillon", "envoye"].includes(q.status) && statusBtn("refuse", "Marquer refusé")}
                {q.status === "accepte" && !signed && !q.invoice_id && statusBtn("brouillon", "Rouvrir pour corriger")}
              </div>
              {q.status === "accepte" && (alreadyInvoiced ? (
                <p className="text-sm">Facturé : <Link className="font-medium text-primary hover:underline" href={`/factures/${linked!.id}`}>{linked!.number ?? "facture brouillon"}</Link> <StatusBadge status={linked!.status} /></p>
              ) : (
                <ConfirmAction action={convertQuoteAction.bind(null, q.id)} label="Convertir en facture" className="w-full"
                  title="Créer la facture brouillon ?"
                  description="Une facture BROUILLON est créée avec les lignes du devis. Elle ne sera ni numérotée ni envoyée : vous devrez la relire puis la valider manuellement."
                  confirmLabel="Créer le brouillon" reservedName={reservedName} largeAmount={largeAmount} />
              ))}
              {q.status === "accepte" && !alreadyInvoiced && (
                <div className="rounded-md bg-muted p-3 text-xs">
                  <b>Prochaines étapes</b>
                  <ul className="mt-1 space-y-1">
                    <li>1. {q.contract_id ? <>Contrat créé : <Link className="text-primary hover:underline" href={`/contrats/${q.contract_id}`}>ouvrir le contrat</Link> (activez-le pour générer les missions)</>
                      : <>Prestation répétée ? Créez le contrat (avec son site) : <ConfirmAction action={createContractFromQuoteAction.bind(null, q.id)} label="Créer le contrat depuis ce devis" variant="outline" size="sm"
                          title="Créer le contrat depuis ce devis ?" description="Un contrat « en cours » et son site sont créés. Rien n'est envoyé ni facturé : vous complétez ensuite les jours de passage puis vous l'activez."
                          confirmLabel="Créer le contrat" reservedName={reservedName} /></>}</li>
                    <li>2. <Link className="text-primary hover:underline" href={`/planning?client=${c.id}`}>Planifier un passage ponctuel</Link></li>
                    <li>3. Après les passages : valider les missions, puis convertir en facture ou laisser la facture du mois se préparer</li>
                  </ul>
                </div>
              )}
              {!alreadyInvoiced && !signed && (
                <ConfirmAction action={deleteQuoteAction.bind(null, q.id)} label="Supprimer le devis" variant="outline" size="sm" className="w-full text-red-700"
                  title={`Supprimer le devis ${q.number} ?`}
                  description={q.status === "accepte" ? "Ce devis est ACCEPTÉ : le supprimer efface la trace de l'acceptation (elle reste visible dans le journal des modifications). Cette action est définitive." : "Le devis et ses lignes seront supprimés définitivement (la trace reste dans le journal des modifications)."}
                  confirmLabel="Oui, supprimer" reservedName={reservedName} />
              )}
              {signed && <p className="text-xs text-muted-foreground">Devis signé : il est conservé tel quel. Pour changer quelque chose, créez un nouveau devis.</p>}
              {alreadyInvoiced && <p className="text-xs text-muted-foreground">Ce devis est lié à une facture : pour le supprimer, supprimez ou annulez d&apos;abord la facture.</p>}
              {linked?.status === "annule" && <p className="text-xs text-muted-foreground">La facture précédente est annulée : une nouvelle peut être créée.</p>}
            </CardContent>
          </Card>
          {!!sigs?.length && (
            <div className="rounded-lg border bg-white p-3 text-sm">
              <div className="mb-1 font-semibold">Signature en ligne</div>
              <ul className="space-y-1 text-xs text-muted-foreground">{(sigs as any[]).map((x) => <li key={x.id}>{new Date(x.created_at).toLocaleDateString("fr-FR")} · {x.signer_email} · <b>{x.status === "signe" ? `signé le ${new Date(x.signed_at).toLocaleDateString("fr-FR")} par ${x.signer_name}` : x.status === "en_attente" ? "en attente de signature" : x.status}</b>{x.status === "signe" && <> · <a className="text-primary underline" href={`/api/signature/${x.id}/pdf`}>document signé</a></>}</li>)}</ul>
            </div>
          )}
          {!!mails?.length && (
            <Card>
              <CardHeader><CardTitle>Historique des envois</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-xs">
                {mails.map((m: any) => (
                  <div key={m.id} className="flex justify-between gap-2"><span>{formatDate(m.sent_at)} · {m.kind === "relance_devis" ? "relance" : "devis"} → {m.to_email}</span><span className={m.ok ? "text-emerald-700" : "text-red-700"}>{m.ok ? "envoyé" : `échec : ${m.error}`}</span></div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
