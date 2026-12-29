import Link from "next/link";
import { Plus, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Empty } from "@/components/crm/page-header";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ClientName } from "@/components/crm/client-name";
import { contractIssues } from "@/lib/domain/contract-check";
import { WEEKDAYS } from "@/lib/domain/schedule";
import { cn, formatDate, formatEUR, formatHours } from "@/lib/utils";
import { numOrNull } from "@/lib/data";
import { ActivityChip } from "@/components/crm/activity-ui";
import { ACTIVITIES, contractActivity, isActivity, isConcierge, type Activity } from "@/lib/domain/activity";
import { monthlyOf } from "@/lib/activity-data";
import { classifyContractsAction } from "@/app/actions/activity";
import { ConfirmAction } from "@/components/crm/confirm-action";
import { Field, Input } from "@/components/ui/form";
import { sendContractForSignatureAction } from "@/app/actions/signature";
import { guessCategory } from "@/lib/contracts/clauses";

export default async function ContractsPage({ searchParams }: { searchParams: { filtre?: string; famille?: string } }) {
  const { data, error } = await createClient()
    .from("contracts").select("*, clients(id, name, email, is_reserved)").order("status").order("label");
  if (error) throw new Error(error.message);

  const { data: sigRows } = await createClient().from("signature_requests").select("contract_id, status, signed_at").eq("kind", "contrat");
  const sigBy = new Map<string, { signed?: string; pending: boolean }>();
  for (const x of (sigRows ?? []) as any[]) { const e = sigBy.get(x.contract_id) ?? { pending: false }; if (x.status === "signe") e.signed = x.signed_at; if (x.status === "en_attente") e.pending = true; sigBy.set(x.contract_id, e); }
  const rows = (data ?? []).map((k: any) => {
    const issues = contractIssues({ ...k, monthly_amount_ht: numOrNull(k.monthly_amount_ht), per_visit_amount_ht: numOrNull(k.per_visit_amount_ht), hours_per_visit: numOrNull(k.hours_per_visit), visits_per_week: numOrNull(k.visits_per_week) });
    const family = contractActivity({ clientId: k.client_id, activity: isActivity(k.activity) ? k.activity : null, label: k.label, terms: k.terms, clientName: k.clients?.name ?? null, monthly: monthlyOf(k) });
    return { k, issues, family, incomplete: k.status === "actif" && issues.blocking.length + issues.warnings.length > 0 };
  });
  const columnReady = (data ?? []).some((k: any) => "activity" in k) || (data ?? []).length === 0;
  const unsaved = columnReady ? (data ?? []).filter((k: any) => !k.activity).length : 0;
  const fam = isActivity(searchParams.famille) ? (searchParams.famille as Activity) : "";
  const famCounts: Record<string, number> = {};
  for (const r of rows) famCounts[r.family] = (famCounts[r.family] ?? 0) + 1;
  const famMonthly = (a: string) => rows.filter((r) => r.family === a && r.k.status === "actif").reduce((t, r) => t + monthlyOf(r.k), 0);
  const href = (key: string) => { const p = new URLSearchParams(); if (key) p.set("famille", key); if (searchParams.filtre) p.set("filtre", searchParams.filtre); const q = p.toString(); return `/contrats${q ? `?${q}` : ""}`; };
  const incompleteCount = rows.filter((r) => r.incomplete).length;
  const shown = (searchParams.filtre === "incomplets" ? rows.filter((r) => r.incomplete) : searchParams.filtre === "a_signer" ? rows.filter((r) => r.k.status === "actif" && !(sigBy.get(r.k.id)?.signed ?? r.k.signed_on)) : rows).filter((r) => (fam ? r.family === fam : searchParams.filtre ? true : !isConcierge(r.family)));

  const unsigned = rows.filter((r) => r.k.status === "actif" && !(sigBy.get(r.k.id)?.signed ?? r.k.signed_on));
  const tarifOf = (k: any) => k.monthly_amount_ht != null ? `${formatEUR(k.monthly_amount_ht)} / mois` : k.per_visit_amount_ht != null ? `${formatEUR(k.per_visit_amount_ht)} / passage` : k.commission_pct != null ? `${String(k.commission_pct).replace(".", ",")} % des revenus` : null;
  const sigBadge = (k: any) => { const sg = sigBy.get(k.id); const on = sg?.signed ?? k.signed_on; return on ? <Badge tone="green">✓ Signé le {formatDate(on)}</Badge> : sg?.pending ? <Badge tone="orange">Signature en attente</Badge> : k.status === "actif" ? <Badge tone="red">Non signé</Badge> : null; };
  const actionsOf = (k: any, grow = false) => (
    <div className={cn("flex items-center gap-1.5", grow ? "w-full" : "flex-nowrap whitespace-nowrap")}>
      <a href={`/api/contrats/${k.id}/pdf?type=${guessCategory(k as any)}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "border-primary/30 text-primary hover:bg-primary/5", grow && "flex-1")}>PDF</a>
      {k.status === "actif" && !(sigBy.get(k.id)?.signed ?? k.signed_on) && (
        <ConfirmAction action={sendContractForSignatureAction.bind(null, k.id)} label={sigBy.get(k.id)?.pending ? "Renvoyer" : "Envoyer à signer"} size="sm" variant="outline" className={cn(sigBy.get(k.id)?.pending ? "border border-primary/30 text-primary hover:bg-primary/5" : "border-0 bg-primary text-primary-foreground hover:bg-primary/90", grow && "flex-1")}
          hidden={{ back: "/contrats", type: guessCategory(k as any) }}
          title={`Envoyer le contrat « ${k.label} » à ${k.clients.name} ?`} description="Le client reçoit le PDF par e-mail avec un lien pour le signer en ligne."
          confirmLabel="Envoyer" reservedName={k.clients.is_reserved ? k.clients.name : null}
          extra={<Field label="Destinataire"><Input name="to" type="email" required defaultValue={k.clients.email ?? ""} placeholder="client@exemple.fr" /></Field>} />
      )}
    </div>
  );

  return (
    <>
      <PageHeader title="Contrats récurrents" subtitle={`${rows.filter((r) => !isConcierge(r.family)).length} contrat(s) de nettoyage · la conciergerie a sa propre page`}
        actions={<Link href="/contrats/new"><Button><Plus className="h-4 w-4" /> Nouveau contrat</Button></Link>} />
      {fam && <p className="mb-4 text-sm text-muted-foreground">{ACTIVITIES.find((a) => a.key === fam)!.hint} · <b className="num font-medium text-foreground">{formatEUR(famMonthly(fam))}</b> HT par mois en contrats actifs. <Link href="/activites" className="font-medium text-primary hover:underline">Voir la rentabilité</Link></p>}
      {unsaved > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          <span>{unsaved} contrat(s) n&apos;ont pas encore de famille enregistrée : elle est devinée d&apos;après l&apos;intitulé. Vérifiez les pastilles, puis enregistrez.</span>
          <form action={classifyContractsAction} className="ml-auto"><Button size="sm" variant="outline">Enregistrer les familles devinées</Button></form>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(() => {
          const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm ${on ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`;
          const f = searchParams.filtre ?? "";
          const unsignedCount = unsigned.length;
          const types = ACTIVITIES.filter((a) => !isConcierge(a.key) && famCounts[a.key]);
          const lk = (o: { famille?: string; filtre?: string }) => { const p = new URLSearchParams(); if (o.famille) p.set("famille", o.famille); if (o.filtre) p.set("filtre", o.filtre); const q = p.toString(); return `/contrats${q ? `?${q}` : ""}`; };
          return (<>
            <Link href="/contrats" className={chip(!fam && !f)}>Tous</Link>
            <Link href={lk({ filtre: "a_signer" })} className={chip(f === "a_signer")}>À signer ({unsignedCount})</Link>
            <Link href={lk({ filtre: "incomplets" })} className={chip(f === "incomplets")}>Incomplets ({incompleteCount})</Link>
            {types.length > 1 && <span className="mx-1 text-xs text-muted-foreground">Type :</span>}
            {types.length > 1 && types.map((a) => <Link key={a.key} href={lk({ famille: a.key })} className={chip(fam === a.key)}>{a.short} ({famCounts[a.key]})</Link>)}
            <Link href="/conciergerie" className="ml-auto text-sm font-medium text-primary hover:underline">Contrats conciergerie →</Link>
          </>);
        })()}
      </div>
      {!searchParams.filtre && unsigned.length > 0 && (
        <p className="mb-4 rounded-md border bg-card px-4 py-3 text-sm">
          <b>{unsigned.length} contrat(s) à signer :</b>{" "}
          {unsigned.map(({ k }, i) => <span key={k.id}>{i > 0 && " · "}<Link href={`/contrats/${k.id}`} className="font-medium text-primary hover:underline">{k.clients?.name ?? k.label}</Link></span>)}
        </p>
      )}
      {incompleteCount > 0 && !searchParams.filtre && (
        <p className="mb-4 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span><b>{incompleteCount} contrat(s) à compléter</b> (le détail est sur chaque ligne) :{" "}
            {rows.filter((r) => r.incomplete).map(({ k }, i) => <span key={k.id}>{i > 0 && " · "}<Link href={`/contrats/${k.id}`} className="font-semibold underline">{k.clients?.name ?? k.label}</Link></span>)}
          </span>
        </p>
      )}
      <Card>
        {!shown.length ? <Empty>Aucun contrat.</Empty> : (<>
          <ul className="divide-y divide-slate-100 md:hidden">
            {shown.map(({ k, issues, incomplete, family }) => (
              <li key={k.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <ClientName id={k.clients.id} name={k.clients.name} reserved={k.clients.is_reserved} />
                    <Link href={`/contrats/${k.id}`} className="mt-0.5 block text-sm text-slate-600 hover:underline">{k.label}</Link>
                  </div>
                  <div className="shrink-0 text-right text-sm font-semibold text-[#14213d]">{tarifOf(k) ?? <Badge tone="red">à renseigner</Badge>}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <ActivityChip a={family} />
                  <StatusBadge status={k.status} />
                  {sigBadge(k)}
                  {numOrNull(k.weekly_hours) != null && <span className="text-xs text-slate-500">{formatHours(numOrNull(k.weekly_hours))} / sem</span>}
                </div>
                {incomplete && (
                  <Link href={`/contrats/${k.id}`} className="block">
                    <Badge tone={issues.blocking.length ? "red" : "orange"}>⚠ À compléter : {[...issues.blocking, ...issues.warnings].slice(0, 3).join(", ")}{issues.blocking.length + issues.warnings.length > 3 ? "…" : ""}</Badge>
                  </Link>
                )}
                {actionsOf(k, true)}
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
          <Table>
            <thead><tr><Th>Client</Th><Th>Contrat</Th><Th>Tarif HT</Th><Th className="hidden 2xl:table-cell">Période</Th><Th>Jours · durée</Th><Th className="hidden 2xl:table-cell">Heures / sem</Th><Th>Statut</Th><Th>Actions</Th></tr></thead>
            <tbody>
              {shown.map(({ k, issues, incomplete, family }) => (
                <Tr key={k.id}>
                  <Td><ClientName id={k.clients.id} name={k.clients.name} reserved={k.clients.is_reserved} /></Td>
                  <Td>
                    <Link href={`/contrats/${k.id}`} className="hover:underline">{k.label}</Link>
                    <span className="mt-1 block"><ActivityChip a={family} /></span>
                    <span className="mt-1 block text-xs text-muted-foreground 2xl:hidden">{k.start_date ? formatDate(k.start_date) : "—"} → {k.end_date ? formatDate(k.end_date) : "—"}{numOrNull(k.weekly_hours) != null ? ` · ${formatHours(numOrNull(k.weekly_hours))} / sem` : ""}</span>
                    {incomplete && (
                      <Link href={`/contrats/${k.id}`} className="mt-1 block">
                        <Badge tone={issues.blocking.length ? "red" : "orange"}>⚠ À compléter : {[...issues.blocking, ...issues.warnings].slice(0, 3).join(", ")}{issues.blocking.length + issues.warnings.length > 3 ? "…" : ""}</Badge>
                      </Link>
                    )}
                  </Td>
                  <Td>{k.monthly_amount_ht != null ? `${formatEUR(k.monthly_amount_ht)} / mois` : k.per_visit_amount_ht != null ? `${formatEUR(k.per_visit_amount_ht)} / passage` : k.commission_pct != null ? <>{String(k.commission_pct).replace(".", ",")} % des revenus{k.commission_base_ht != null && <span className="block text-xs text-muted-foreground">≈ {formatEUR(Number(k.commission_pct) / 100 * Number(k.commission_base_ht))} / mois</span>}</> : <Badge tone="red">à renseigner</Badge>}</Td>
                  <Td className="hidden whitespace-nowrap 2xl:table-cell">{k.start_date ? formatDate(k.start_date) : "—"} → {k.end_date ? formatDate(k.end_date) : "—"}</Td>
                  <Td className="text-xs">
                    {k.weekdays?.length ? WEEKDAYS.filter(([n]) => k.weekdays.includes(n)).map(([, l]) => l).join(" · ") : k.visits_per_week != null ? `${k.visits_per_week}×/sem` : "—"}
                    {k.hours_per_visit != null ? ` · ${k.hours_per_visit} h` : ""}
                    {k.assignee ? <span className="block text-muted-foreground">{k.assignee}</span> : null}
                  </Td>
                  <Td className="hidden font-semibold 2xl:table-cell">{numOrNull(k.weekly_hours) != null ? formatHours(numOrNull(k.weekly_hours)) : <span className="text-xs font-normal text-muted-foreground">—</span>}</Td>
                  <Td><div className="flex flex-wrap items-center gap-1.5"><StatusBadge status={k.status} />{sigBadge(k)}</div></Td>
                  <Td>{actionsOf(k)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          </div>
        </>)}
      </Card>
    </>
  );
}
