import Link from "next/link";
import { AlertTriangle, FilePen, Plus, Receipt, Send, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { PageHeader, Empty } from "@/components/crm/page-header";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Stat } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";
import { ReservedBadge } from "@/components/ui/badge";
import { ConfirmAction } from "@/components/crm/confirm-action";
import { deleteDraftAction, resendInvoiceAction } from "@/app/actions/invoices";
import { markInvoicePaidAction } from "@/app/actions/payments";
import { Field, Input } from "@/components/ui/form";
import { cn, daysBetween, dueInfo, formatDate, formatEUR } from "@/lib/utils";
import { ActivityChip, ActivityTabs } from "@/components/crm/activity-ui";
import { invoiceActivity, isActivity, type Activity } from "@/lib/domain/activity";
import { loadActivityModel } from "@/lib/activity-data";

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export default async function InvoicesPage({ searchParams }: { searchParams: { statut?: string; famille?: string } }) {
  const supabase = createClient();
  // Les lectures partent ensemble ; seules les factures attendent la mise à jour des retards.
  const overdue = Promise.resolve(supabase.rpc("refresh_overdue"));
  const [settings, { data: all, error }, model, { data: opens }] = await Promise.all([
    getSettings(supabase),
    overdue.then(() => supabase.from("invoices").select("*, clients(id, name, email, is_reserved)").order("created_at", { ascending: false })),
    loadActivityModel(supabase),
    supabase.from("email_opens").select("entity_id, first_opened_at").eq("entity", "invoice").not("first_opened_at", "is", null)
  ]);
  if (error) throw new Error(error.message);
  const famOf = (i: any): Activity => invoiceActivity({ activity: isActivity(i.activity) ? (i.activity as Activity) : null, clientId: i.client_id }, model.byClient);
  const famSel = isActivity(searchParams.famille) ? (searchParams.famille as Activity) : "";
  const allRows = (all ?? []) as any[];
  const openedAt = new Map<string, string>();
  for (const o of (opens ?? []) as any[]) { const prev = openedAt.get(o.entity_id); if (!prev || o.first_opened_at < prev) openedAt.set(o.entity_id, o.first_opened_at); }
  const famCounts: Record<string, number> = {};
  for (const i of allRows) if (i.status !== "annule") famCounts[famOf(i)] = (famCounts[famOf(i)] ?? 0) + 1;
  const rows = allRows.filter((i) => !famSel || famOf(i) === famSel);

  const toSend = (i: any) => i.billing_month && !i.sent_at && ["envoye", "en_retard"].includes(i.status);
  const filters: Record<string, (i: any) => boolean> = {
    a_valider: (i) => i.status === "brouillon", a_envoyer: toSend, envoye: (i) => i.status === "envoye", en_retard: (i) => i.status === "en_retard", paye: (i) => i.status === "paye", annule: (i) => i.status === "annule",
    ce_mois: (i) => i.status !== "brouillon" && i.status !== "annule" && !!i.issue_date?.startsWith(new Date().toISOString().slice(0, 7))
  };
  const current = searchParams.statut && filters[searchParams.statut] ? searchParams.statut : "";
  const data = current ? rows.filter(filters[current]) : rows;
  const count = (k: string) => rows.filter(filters[k]).length;

  const open = rows.filter((i) => ["envoye", "en_retard"].includes(i.status));
  const outstanding = open.reduce((a, i) => a + n(i.total_ttc) - n(i.paid_amount), 0);
  const late = rows.filter(filters.en_retard);
  const drafts = rows.filter(filters.a_valider);
  const month = new Date().toISOString().slice(0, 7);
  const billedMonth = rows.filter((i) => i.status !== "brouillon" && i.status !== "annule" && i.issue_date?.startsWith(month)).reduce((a, i) => a + n(i.total_ht), 0);

  const tabs = [
    { href: "/factures", label: "Toutes", count: rows.length, active: !current },
    { href: "/factures?statut=a_valider", label: "À valider", count: count("a_valider"), active: current === "a_valider" },
    { href: "/factures?statut=a_envoyer", label: "À envoyer", count: count("a_envoyer"), active: current === "a_envoyer" },
    { href: "/factures?statut=envoye", label: "Émises", count: count("envoye"), active: current === "envoye" },
    { href: "/factures?statut=en_retard", label: "En retard", count: count("en_retard"), active: current === "en_retard" },
    { href: "/factures?statut=ce_mois", label: "Facturées ce mois", count: count("ce_mois"), active: current === "ce_mois" },
    { href: "/factures?statut=paye", label: "Payées", count: count("paye"), active: current === "paye" },
    { href: "/factures?statut=annule", label: "Annulées", count: count("annule"), active: current === "annule" }
  ];

  return (
    <>
      <PageHeader title="Factures" subtitle="Les factures créées à la main restent en brouillon jusqu'à votre validation ; les factures mensuelles automatiques suivent les règles de « Facturation automatique »."
        actions={<Link href="/factures/new" className={cn(buttonVariants({}))}><Plus className="h-5 w-5" /> Nouvelle facture</Link>} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="À encaisser (TTC)" value={formatEUR(outstanding)} sub={`${open.length} facture(s) ouverte(s)`} tone="orange" icon={Wallet} href="/factures?statut=envoye" />
        <Stat label="En retard" value={late.length} sub={late.length ? formatEUR(late.reduce((a, i) => a + n(i.total_ttc) - n(i.paid_amount), 0)) : "rien en retard"} tone={late.length ? "red" : "green"} icon={AlertTriangle} href="/factures?statut=en_retard" />
        <Stat label="Brouillons à valider" value={drafts.length} sub={formatEUR(drafts.reduce((a, i) => a + n(i.total_ht), 0)) + " HT"} tone="violet" icon={FilePen} href="/factures?statut=a_valider" />
        <Stat label="Facturé ce mois (HT)" value={formatEUR(billedMonth)} sub={`${count("ce_mois")} facture(s) : voir la liste`} tone="green" icon={Send} href="/factures?statut=ce_mois" />
      </div>

      <ActivityTabs current={famSel} counts={famCounts} href={(k) => { const p = new URLSearchParams(); if (k) p.set("famille", k); if (searchParams.statut) p.set("statut", searchParams.statut); const q = p.toString(); return `/factures${q ? `?${q}` : ""}`; }} />
      <Tabs items={tabs.map((t) => ({ ...t, href: famSel ? `${t.href}${t.href.includes("?") ? "&" : "?"}famille=${famSel}` : t.href }))} />

      {/* Marges resserrées sous 1536 px : le tableau tient sans défilement sur un portable. */}
      <Card>
        {!data.length ? <Empty icon={Receipt} action={<Link href="/factures/new" className={cn(buttonVariants({ size: "sm" }))}>Créer une facture</Link>}>Aucune facture dans cette vue.</Empty> : (
          <Table className="[&_td]:px-3 [&_th]:px-3 2xl:[&_td]:px-5 2xl:[&_th]:px-5">
            <thead><tr><Th>N°</Th><Th>Client</Th><Th className="hidden 2xl:table-cell">Objet</Th><Th className="hidden md:table-cell">Échéance</Th><Th className="hidden 2xl:table-cell text-right">HT</Th><Th className="text-right">TTC</Th><Th>Statut</Th><Th /></tr></thead>
            <tbody>
              {data.map((i: any) => {
                const lateDays = ["envoye", "en_retard"].includes(i.status) && i.due_date ? daysBetween(i.due_date) : 0;
                return (
                  <Tr key={i.id} className={i.clients.is_reserved ? "bg-red-50/60" : ""}>
                    <Td className="whitespace-nowrap"><Link href={`/factures/${i.id}`} className="font-bold text-[#14213d] hover:text-[#1d6fe0] hover:underline">{i.number ?? "Brouillon"}</Link></Td>
                    <Td>
                      <Link href={`/clients/${i.clients.id}`} className="flex items-center gap-3 hover:underline">
                        <Avatar name={i.clients.name} size="sm" /><span className="font-medium text-slate-800">{i.clients.name}</span>
                      </Link>
                      {i.clients.is_reserved && <ReservedBadge className="mt-1" />}
                      <span className="mt-1 block"><ActivityChip a={famOf(i)} /></span>
                    </Td>
                    <Td className="hidden max-w-[14rem] truncate text-slate-500 2xl:table-cell">{i.subject}</Td>
                    <Td className="hidden whitespace-nowrap md:table-cell">{formatDate(i.due_date)}{(() => { const d = dueInfo(i.due_date, i.status); return d ? <span className={`mt-1 block w-fit rounded-full px-2 py-0.5 text-xs font-bold 2xl:ml-2 2xl:mt-0 2xl:inline ${d.tone === "red" ? "bg-red-100 text-red-800" : d.tone === "orange" ? "bg-orange-100 text-orange-800" : "bg-emerald-100 text-emerald-800"}`}>{d.label}</span> : null; })()}</Td>
                    <Td className="hidden whitespace-nowrap text-right text-slate-600 2xl:table-cell">{formatEUR(i.total_ht)}</Td>
                    <Td className="whitespace-nowrap text-right font-bold text-slate-900">{formatEUR(i.total_ttc)}</Td>
                    <Td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={i.status} />
                        {i.status === "brouillon" && i.billing_month && <Badge tone="blue">auto</Badge>}
                        {["envoye", "en_retard"].includes(i.status) && !i.sent_at && <Badge tone="orange">non envoyée</Badge>}
                        {openedAt.has(i.id) && i.status !== "paye" && <Badge tone="blue">👁 ouverte</Badge>}
                        {i.reminder_count > 0 && i.status !== "paye" && <Badge tone="gray">relancée ×{i.reminder_count}</Badge>}
                        {i.status === "en_retard" && lateDays >= settings.unpaid_alert_days && <Badge tone="red">⚠ &gt; {settings.unpaid_alert_days} j</Badge>}
                      </div>
                    </Td>
                    <Td className="text-right">
                      {(() => {
                        const back = current || famSel ? `/factures?${[current && `statut=${current}`, famSel && `famille=${famSel}`].filter(Boolean).join("&")}` : "/factures";
                        const reserved = i.clients.is_reserved ? i.clients.name : null;
                        const live = ["envoye", "en_retard"].includes(i.status);
                        return (
                          <div className="flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
                            {i.number && i.status !== "brouillon" && <a href={`/api/factures/${i.id}/pdf`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "border-[#14213d]/30 bg-white text-[#14213d] hover:bg-[#14213d]/5")}>PDF</a>}
                            {i.status === "brouillon" && <Link href={`/factures/${i.id}`} className={cn(buttonVariants({ size: "sm" }))}>Valider & envoyer</Link>}
                            {i.status !== "brouillon" && i.status !== "annule" && (
                              <ConfirmAction action={resendInvoiceAction.bind(null, i.id)} label={i.sent_at ? "Renvoyer" : "Envoyer"} size="sm" variant="outline" className={i.sent_at ? "border border-[#1d6fe0]/40 bg-[#1d6fe0]/10 text-[#1d6fe0] hover:bg-[#1d6fe0]/15" : "border-0 bg-[#1d6fe0] text-white hover:bg-[#1559bd]"}
                                hidden={{ back }} title={`Envoyer la facture ${i.number} à ${i.clients.name} ?`} description="Le PDF est joint au message (même numéro, même statut)."
                                confirmLabel="Envoyer" reservedName={reserved}
                                extra={<Field label="Destinataire"><Input name="to" type="email" required defaultValue={i.clients.email ?? ""} placeholder="client@exemple.fr" /></Field>} />
                            )}
                            {live && (
                              <ConfirmAction action={markInvoicePaidAction.bind(null, i.id)} label="Payée" size="sm" variant="outline" className="border border-[#15803d]/40 bg-[#e8f6ee] text-[#15803d] hover:bg-[#d7efe0]"
                                hidden={{ back }} title={`Marquer la facture ${i.number} comme payée ?`}
                                description={`Le reste dû (${formatEUR(n(i.total_ttc) - n(i.paid_amount))}) est enregistré comme réglé par virement, aujourd'hui. Pour un paiement partiel, ouvrez la facture.`}
                                confirmLabel="Oui, payée" reservedName={reserved} />
                            )}
                            {i.status === "brouillon" && (
                              <ConfirmAction action={deleteDraftAction.bind(null, i.id)} label="Supprimer" variant="outline" size="sm" className="border border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                                title="Supprimer ce brouillon ?" description={`Brouillon de ${formatEUR(i.total_ht)} HT pour ${i.clients.name}. Aucun numéro n'a été consommé : la suppression est sans conséquence comptable (trace dans le journal).`} confirmLabel="Oui, supprimer" />
                            )}
                          </div>
                        );
                      })()}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
