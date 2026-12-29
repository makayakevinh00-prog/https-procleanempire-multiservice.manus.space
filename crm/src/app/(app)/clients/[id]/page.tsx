import Link from "next/link";
import { notFound } from "next/navigation";
import { Sparkles, Archive, FilePlus, Mail, MapPin, Pencil, Phone, Plus, Receipt, Repeat, Trash2, Undo2, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { clientImpact } from "@/lib/impact";
import { Empty } from "@/components/crm/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Avatar } from "@/components/ui/avatar";
import { Stat } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";
import { StatusBadge, ReservedBadge } from "@/components/ui/badge";
import { Table, Td, Tr } from "@/components/ui/table";
import { ConfirmAction } from "@/components/crm/confirm-action";
import { enrichClientAction, addInteractionAction, addClientEmailAction, deleteClientEmailAction, setPipelineAction, toggleClientEmailInvoicesAction } from "@/app/actions/clients";
import { archiveClientAction, deleteClientAction, deleteInteractionAction } from "@/app/actions/manage";
import { createMandateLinkAction, sendMandateLinkAction, createAndSendMandateAction } from "@/app/actions/sepa";
import { sendClientInvoicesAction } from "@/app/actions/invoices";
import { logCallAction } from "@/app/actions/prospection";
import { RecipientPicker } from "@/components/crm/recipient-picker";
import { remainingOf, sendable } from "@/lib/invoice-batch";
import { isOwner } from "@/lib/auth";
import { loadRecipients } from "@/lib/recipients";
import { PreparedMails, type PreparedMail } from "@/components/crm/prepared-mails";
import { chronologie } from "@/lib/client-360";
import { PIPELINE, PIPELINE_LABEL, PIPELINE_TONE, type Pipeline } from "@/lib/request-type";
import { cn, dueInfo, formatDate, formatEUR, formatHours } from "@/lib/utils";

const KIND: Record<string, string> = { passage: "🧹 Passage", anomalie: "⚠️ Anomalie", reclamation: "⚠️ Réclamation", signature: "✍️ Signature", appel: "📞 Appel", email: "✉️ E-mail", rdv: "📅 RDV", note: "📝 Note", relance: "🔔 Relance", devis: "📄 Devis", facture: "🧾 Facture", autre: "• Autre", demande: "🌐 Demande du site", statut: "🔀 Étape" };
const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export default async function ClientPage({ params, searchParams }: { params: { id: string }; searchParams: { onglet?: string } }) {
  const supabase = createClient();
  const { data: c } = await supabase.from("clients").select("*").eq("id", params.id).maybeSingle();
  if (!c) notFound();

  const owner = await isOwner();
  const { data: emails } = await supabase.from("client_emails").select("*").eq("client_id", c.id).order("created_at");
  const [contracts, quotes, invoices, interactions, impact] = await Promise.all([
    supabase.from("contracts").select("*").eq("client_id", c.id).order("created_at"),
    supabase.from("quotes").select("id, number, status, subject, total_ht, invoice_id, issue_date").eq("client_id", c.id).order("number", { ascending: false }),
    supabase.from("invoices").select("id, number, status, subject, total_ht, total_ttc, paid_amount, due_date, issue_date").eq("client_id", c.id).order("created_at", { ascending: false }),
    supabase.from("interactions").select("*").eq("client_id", c.id).order("occurred_at", { ascending: false }).limit(200),
    clientImpact(c.id)
  ]);
  const [sites, passages, anomalies, signatures] = await Promise.all([
    supabase.from("sites").select("id, name, address, city, status").eq("client_id", c.id).order("name"),
    supabase.from("interventions").select("id, title, scheduled_date, stage").eq("client_id", c.id).order("scheduled_date", { ascending: false }).limit(200),
    supabase.from("mission_issues").select("id, kind, description, status, created_at").eq("client_id", c.id).order("created_at", { ascending: false }).limit(100),
    // Réservées au patron par la base : vide pour les autres comptes.
    supabase.from("signature_requests").select("id, kind, doc_number, signed_at, quote_id, contract_id").eq("client_id", c.id).eq("status", "signe").order("signed_at", { ascending: false })
  ]);
  const inv = invoices.data ?? [];
  const timeline = chronologie({ interactions: interactions.data, passages: passages.data, anomalies: anomalies.data, factures: inv, devis: quotes.data, signatures: signatures.data });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  const prochains = (passages.data ?? []).filter((p) => p.scheduled_date >= today).reverse().slice(0, 5);
  const ouvertes = (anomalies.data ?? []).filter((a) => a.status === "ouverte");
  const loadError = [sites, passages, anomalies].find((r) => r.error)?.error?.message;
  const recipients = await loadRecipients(supabase, c.id);
  const prepared = owner && !c.is_reserved ? (((await supabase.from("jarvis_actions").select("id, agent_key, created_at, payload").eq("kind", "send_email").eq("status", "proposed").filter("payload->>client_id", "eq", c.id).order("created_at", { ascending: false })).data ?? []) as PreparedMail[]).filter((m) => m.payload?.subject && m.payload?.body) : [];
  const unanswered = owner ? ((await supabase.from("inbound_emails").select("id", { count: "exact", head: true }).eq("client_id", c.id).eq("status", "a_repondre")).count ?? 0) : 0;
  const issued = inv.filter((i) => i.status !== "brouillon" && i.status !== "annule");
  const billedHt = issued.reduce((a, i) => a + n(i.total_ht), 0);
  const due = inv.filter((i) => ["envoye", "en_retard"].includes(i.status)).reduce((a, i) => a + n(i.total_ttc) - n(i.paid_amount), 0);
  const lateCount = inv.filter((i) => i.status === "en_retard").length;
  const activeContracts = (contracts.data ?? []).filter((k) => k.status === "actif").length;

  const tab = ["contrats", "documents", "historique"].includes(searchParams.onglet ?? "") ? searchParams.onglet! : "resume";
  const base = `/clients/${c.id}`;
  const tabs = [
    { href: base, label: "Résumé", active: tab === "resume" },
    { href: `${base}?onglet=contrats`, label: "Contrats", count: contracts.data?.length ?? 0, active: tab === "contrats" },
    { href: `${base}?onglet=documents`, label: "Devis & factures", count: (quotes.data?.length ?? 0) + inv.length, active: tab === "documents" },
    { href: `${base}?onglet=historique`, label: "Historique", count: timeline.length, active: tab === "historique" }
  ];
  const address = [c.address, [c.postal_code, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const reservedName = c.is_reserved ? c.name : null;
  const archived = c.status === "inactif";

  return (
    <>
      {/* Bandeau du client */}
      <Card className={cn("mb-5 overflow-hidden", c.is_reserved && "border-2 border-red-500")}>
        {c.is_reserved && <div role="alert" className="bg-red-50 px-6 py-2.5 text-sm text-red-900"><b>🔒 CONTACT RÉSERVÉ.</b> Aucune action automatique (relances, rapprochement, envoi). Toute action manuelle demande une confirmation explicite. {c.reserved_reason}</div>}
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:flex-wrap sm:items-start sm:gap-5 sm:p-6">
          <Avatar name={c.name} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[28px]">{c.name}</h1>
              {c.is_reserved && <ReservedBadge />}
              {archived && <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700">Archivé</span>}
              {c.pipeline && <span className={cn("rounded-full px-3 py-1 text-xs font-bold", PIPELINE_TONE[c.pipeline as Pipeline])}>{PIPELINE_LABEL[c.pipeline as Pipeline]}</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-slate-600">
              <span className="capitalize">{c.kind}</span>
              {address && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-slate-400" />{address}</span>}
              {c.source && <span>Origine : {c.source}</span>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {c.phone && <a href={`tel:${c.phone}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}><Phone className="h-4 w-4 text-emerald-600" /> {c.phone}</a>}
              {c.email && <a href={`mailto:${c.email}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}><Mail className="h-4 w-4 text-sky-600" /> {c.email}</a>}
              <Link href={`${base}/edit`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}><Pencil className="h-4 w-4" /> Modifier</Link>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/devis/new?client=${c.id}`} className={cn(buttonVariants({}))}><FilePlus className="h-5 w-5" /> Nouveau devis</Link>
            <Link href={`/factures/new?client=${c.id}`} className={cn(buttonVariants({ variant: "outline" }))}><Receipt className="h-5 w-5" /> Nouvelle facture</Link>
          </div>
        </div>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Facturé (HT)" value={formatEUR(billedHt)} sub={`${issued.length} facture(s) émise(s)`} tone="green" icon={Receipt} />
        <Stat label="Reste à encaisser" value={formatEUR(due)} sub={lateCount ? `${lateCount} en retard` : "aucun retard"} tone={lateCount ? "red" : "orange"} icon={Wallet} />
        <Stat label="Contrats actifs" value={activeContracts} sub={`${contracts.data?.length ?? 0} au total`} tone="blue" icon={Repeat} />
        <Stat label="Devis" value={quotes.data?.length ?? 0} sub={`${(quotes.data ?? []).filter((q) => q.status === "envoye").length} en attente de réponse`} tone="violet" icon={FilePlus} />
      </div>

      {unanswered > 0 && <Link href="/boite" className="mb-4 flex items-center gap-2 rounded-xl border border-sky-300 bg-sky-50/40 px-4 py-2 text-sm font-medium text-sky-900 hover:bg-sky-50"><Mail className="h-4 w-4" />{unanswered} mail(s) de ce client à répondre — ouvrir la boîte</Link>}
      <PreparedMails mails={prepared} recipients={recipients} back={`/clients/${c.id}`} />

      <Tabs items={tabs} />

      {tab === "resume" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Coordonnées et notes</CardTitle>{c.kind === "entreprise" && <form action={enrichClientAction.bind(null, c.id)}><Button size="sm" variant="outline"><Sparkles className="mr-1.5 h-4 w-4" /> Enrichir depuis l&apos;annuaire</Button></form>}</CardHeader>
            <CardContent className="grid gap-x-8 gap-y-4 text-[15px] sm:grid-cols-2">
              <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">E-mail</div>{c.email ?? "—"}</div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Téléphone</div>{c.phone ?? "—"}</div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Adresse</div>{address || "—"}</div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">SIRET</div>{c.siret ?? "—"}</div>
              {c.siren && <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">SIREN</div>{c.siren}</div>}
              {c.vat_number && <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">N° de TVA</div>{c.vat_number}</div>}
              {c.naf_code && <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Code NAF</div>{c.naf_code}</div>}
              {c.legal_form && <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Forme juridique</div>{c.legal_form}</div>}
              {c.creation_date && <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Création</div>{formatDate(c.creation_date)}</div>}
              {c.manager && <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Dirigeant</div>{c.manager}</div>}
              {c.registry_status && <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Statut officiel</div>{c.registry_status === "cesse" ? <span className="font-semibold text-red-700">Entreprise cessée</span> : "En activité"}{c.registry_checked_at ? <span className="text-xs text-slate-400"> · vérifié le {formatDate(c.registry_checked_at)}</span> : null}</div>}
              {c.notes && <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 sm:col-span-2">{c.notes}</p>}
            </CardContent>
          </Card>

          {!c.is_reserved && !archived && (
            <Card className="lg:col-span-3">
              <CardHeader><CardTitle>Rendez-vous &amp; rappel</CardTitle></CardHeader>
              <CardContent className="space-y-4 text-sm">
                <p className="text-slate-500">Ajoutés automatiquement à votre calendrier Outlook (abonnement du lien de calendrier), avec une alerte avant l&apos;heure. Aucun e-mail n&apos;est envoyé au client.</p>
                {(c.appointment_at || c.next_call_at) && (
                  <ul className="space-y-1 rounded-xl bg-slate-50 p-3">
                    {c.appointment_at && <li>📅 <b>RDV</b> : {new Date(c.appointment_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{c.appointment_place ? ` — ${c.appointment_place}` : ""}</li>}
                    {c.next_call_at && <li>🔔 <b>Rappel</b> : {new Date(c.next_call_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{c.next_call_note ? ` — ${c.next_call_note}` : ""}</li>}
                  </ul>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  <form action={logCallAction.bind(null, c.id)} className="space-y-3 rounded-xl border p-4">
                    <input type="hidden" name="outcome" value="rdv_pris" /><input type="hidden" name="back" value={base} />
                    <div className="font-semibold">Fixer un rendez-vous</div>
                    <Field label="Date et heure"><Input type="datetime-local" name="rdv_at" required /></Field>
                    <Field label="Lieu (facultatif)"><Input name="rdv_place" placeholder="Adresse ou visio" /></Field>
                    <Field label="Note (facultatif)"><Input name="note" placeholder="Objet du rendez-vous" /></Field>
                    <Button size="sm">Enregistrer le RDV</Button>
                  </form>
                  <form action={logCallAction.bind(null, c.id)} className="space-y-3 rounded-xl border p-4">
                    <input type="hidden" name="outcome" value="a_rappeler" /><input type="hidden" name="rappel" value="perso" /><input type="hidden" name="back" value={base} />
                    <div className="font-semibold">Programmer un rappel</div>
                    <Field label="Date et heure"><Input type="datetime-local" name="rappel_at" required /></Field>
                    <Field label="Note (facultatif)"><Input name="note" placeholder="Pourquoi rappeler" /></Field>
                    <Button size="sm" variant="outline">Enregistrer le rappel</Button>
                  </form>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="lg:col-span-3">
            <CardHeader><CardTitle>Sites, passages et anomalies</CardTitle></CardHeader>
            <CardContent className="grid gap-x-8 gap-y-5 text-sm sm:grid-cols-2 xl:grid-cols-4">
              {loadError && <p className="text-red-700 sm:col-span-2 xl:col-span-4">Lecture impossible : {loadError}</p>}
              <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Sites ({sites.data?.length ?? 0})</div>
                {sites.data?.length ? <ul className="space-y-1">{sites.data.map((s) => <li key={s.id}><Link href={`/sites/${s.id}`} className="font-medium hover:underline">{s.name}</Link>{s.city ? <span className="text-slate-500"> · {s.city}</span> : null}</li>)}</ul> : "Aucun site."}</div>
              <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Prochains passages</div>
                {prochains.length ? <ul className="space-y-1">{prochains.map((p) => <li key={p.id}><Link href={`/missions/${p.id}`} className="hover:underline">{formatDate(p.scheduled_date)} · {p.title}</Link></li>)}</ul> : "Aucun passage prévu."}</div>
              <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Anomalies ouvertes ({ouvertes.length})</div>
                {ouvertes.length ? <ul className="space-y-1">{ouvertes.map((a) => <li key={a.id}><Link href="/missions/problemes" className="text-red-700 hover:underline">{a.description}</Link></li>)}</ul> : "Aucune."}</div>
              <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Documents signés en ligne</div>
                {signatures.data?.length ? <ul className="space-y-1">{signatures.data.map((s) => <li key={s.id}>{s.quote_id || s.contract_id ? <Link href={s.quote_id ? `/devis/${s.quote_id}` : `/contrats/${s.contract_id}`} className="font-medium hover:underline">{s.doc_number}</Link> : s.doc_number}<span className="text-slate-500"> · {formatDate(s.signed_at)}</span></li>)}</ul> : "Aucun."}</div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader><CardTitle>Adresses e-mail du client</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-slate-500">À l&apos;envoi d&apos;une facture, vous choisissez à qui l&apos;envoyer, ou vous cochez tout le monde.</p>
              <ul className="divide-y rounded-lg border">
                <li className="flex items-center gap-3 px-3 py-2"><span className="flex-1">{c.email ?? <span className="text-red-700">Aucune adresse principale</span>}</span><span className="text-xs text-slate-500">principale</span></li>
                {(emails ?? []).map((e: any) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate">{e.email}{e.label ? <span className="text-slate-500"> · {e.label}</span> : null}</span>
                    <form action={toggleClientEmailInvoicesAction.bind(null, c.id, e.id, !e.for_invoices)}><button className={`rounded-full px-2.5 py-1 text-xs font-semibold ${e.for_invoices ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{e.for_invoices ? "Reçoit les factures" : "Factures : non"}</button></form>
                    <form action={deleteClientEmailAction.bind(null, c.id, e.id)}><button className="text-xs text-red-700 hover:underline">Supprimer</button></form>
                  </li>
                ))}
              </ul>
              <form action={addClientEmailAction.bind(null, c.id)} className="flex flex-wrap items-end gap-2">
                <label className="block"><span className="text-xs text-slate-500">Nouvelle adresse</span><input name="email" type="email" required placeholder="compta@exemple.fr" className="mt-1 h-10 w-64 rounded-md border px-3" /></label>
                <label className="block"><span className="text-xs text-slate-500">Rôle (facultatif)</span><input name="label" placeholder="Comptabilité, gérant…" className="mt-1 h-10 w-48 rounded-md border px-3" /></label>
                <label className="flex h-10 items-center gap-2"><input type="checkbox" name="for_invoices" defaultChecked /> Reçoit les factures</label>
                <button className="h-10 rounded-md bg-primary px-4 font-semibold text-white">Ajouter</button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Étape commerciale</CardTitle></CardHeader>
            <CardContent>
              <form action={setPipelineAction.bind(null, c.id)} className="space-y-3">
                <Select name="pipeline" defaultValue={c.pipeline ?? ""}><option value="">— Aucune —</option>{PIPELINE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                <Button variant="outline" className="w-full">Changer l&apos;étape</Button>
                <p className="text-xs text-slate-500">L&apos;étape suit automatiquement vos devis et contrats ; chaque changement est daté dans l&apos;historique.</p>
              </form>
            </CardContent>
          </Card>

          {owner && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Prélèvement SEPA</CardTitle>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", c.sepa_mandate_status === "actif" ? "bg-[#e6f1ea] text-[#2f7a55]" : c.sepa_mandate_status === "revoque" ? "bg-[#f6e4e1] text-[#b3382c]" : c.sepa_mandate_status === "en_attente" ? "bg-[#f7ecdb] text-[#8f5a12]" : "bg-secondary text-muted-foreground")}>
                  {c.sepa_mandate_status === "actif" ? "Mandat actif" : c.sepa_mandate_status === "revoque" ? "Mandat révoqué" : c.sepa_mandate_status === "en_attente" ? "En attente de signature" : "Pas de mandat"}
                </span>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {c.sepa_mandate_status === "actif"
                  ? <p className="text-muted-foreground">Mandat signé{c.sepa_mandate_at ? ` le ${formatDate(c.sepa_mandate_at)}` : ""}{c.sepa_last4 ? `, IBAN se terminant par ${c.sepa_last4}` : ""}. Le bouton « Prélever » apparaît sur ses factures émises.</p>
                  : <p className="text-muted-foreground">Le client saisit son IBAN et signe le mandat en ligne, chez Stripe. Rien n&apos;est prélevé à cette étape, et aucun prélèvement ne part sans votre clic sur une facture.</p>}
                {c.sepa_mandate_url && c.sepa_mandate_status !== "actif" && (
                  <div className="rounded-xl bg-secondary p-3">
                    <p className="mb-1.5 text-[13px] font-medium text-foreground">Lien à envoyer au client{c.sepa_mandate_url_at ? ` (créé le ${formatDate(c.sepa_mandate_url_at)}, valable 24 h)` : ""}</p>
                    <input readOnly value={c.sepa_mandate_url} aria-label="Lien de mandat" className="w-full rounded-lg border bg-white px-3 py-2 text-[13px]" />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <form action={sendMandateLinkAction.bind(null, c.id)}><Button>Envoyer au client par e-mail</Button></form>
                      <a href={c.sepa_mandate_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg border bg-white px-3 text-[13px] font-medium">Ouvrir le lien</a>
                    </div>
                  </div>
                )}
                {c.sepa_mandate_status !== "actif" && (
                  <form action={createAndSendMandateAction.bind(null, c.id)}><Button>Créer le lien et l&apos;envoyer au client</Button></form>
                )}
                <form action={createMandateLinkAction.bind(null, c.id)}>
                  <Button variant="outline">{c.sepa_mandate_status === "actif" ? "Refaire signer un mandat" : c.sepa_mandate_url ? "Créer un nouveau lien" : "Créer le lien de mandat"}</Button>
                </form>
              </CardContent>
            </Card>
          )}

          <Card className="lg:col-span-3 border-red-200/70">
            <CardHeader><CardTitle>Gérer cette fiche</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <ConfirmAction action={archiveClientAction.bind(null, c.id, !archived)} label={archived ? "Réactiver le client" : "Archiver le client"} variant="outline"
                title={archived ? "Réactiver ce client ?" : "Archiver ce client ?"}
                description={archived ? "Le client reprend sa place dans les listes." : "Le client disparaît des listes et des factures automatiques, mais tout son historique et ses factures restent consultables. C'est réversible."}
                confirmLabel={archived ? "Réactiver" : "Archiver"} reservedName={reservedName} />
              {impact.issued > 0 ? (
                <p className="max-w-xl text-sm text-slate-600"><Trash2 className="mr-1 inline h-4 w-4 text-slate-400" />Suppression impossible : <b>{impact.issued} facture(s) émise(s)</b> doivent être conservées (obligation légale). Archivez le client à la place.</p>
              ) : (
                <ConfirmAction action={deleteClientAction.bind(null, c.id)} label="Supprimer le client" variant="outline" className="border-red-300 text-red-700 hover:bg-red-50"
                  title={`Supprimer ${c.name} ?`}
                  description={<>Seront supprimés définitivement : <b>{impact.quotes} devis</b>, <b>{impact.drafts} brouillon(s) de facture</b>, <b>{impact.contracts} contrat(s)</b>, <b>{impact.sites} site(s)</b>, <b>{impact.missions} mission(s)</b> et <b>{impact.interactions} ligne(s) d&apos;historique</b>. Une trace reste dans le Journal.</>}
                  confirmLabel="Oui, tout supprimer" reservedName={reservedName} />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "contrats" && (
        <Card>
          <CardHeader><CardTitle>Contrats récurrents</CardTitle>
            <Link href={`/contrats/new?client=${c.id}`} className={cn(buttonVariants({ size: "sm" }))}><Plus className="h-4 w-4" /> Nouveau contrat</Link></CardHeader>
          {!contracts.data?.length ? <Empty icon={Repeat} action={<Link href={`/contrats/new?client=${c.id}`} className={cn(buttonVariants({ size: "sm" }))}>Créer un contrat</Link>}>Aucun contrat pour ce client.</Empty> : (
            <Table><tbody>
              {contracts.data.map((k) => (
                <Tr key={k.id}>
                  <Td><Link href={`/contrats/${k.id}`} className="font-semibold text-slate-900 hover:underline">{k.label}</Link></Td>
                  <Td>{k.monthly_amount_ht != null ? `${formatEUR(k.monthly_amount_ht)}/mois` : k.per_visit_amount_ht != null ? `${formatEUR(k.per_visit_amount_ht)}/passage` : "—"}</Td>
                  <Td>{formatHours(k.weekly_hours == null ? null : Number(k.weekly_hours))}/sem</Td>
                  <Td><StatusBadge status={k.status} /></Td>
                </Tr>
              ))}
            </tbody></Table>
          )}
        </Card>
      )}

      {tab === "documents" && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Devis</CardTitle><Link href={`/devis/new?client=${c.id}`} className={cn(buttonVariants({ size: "sm" }))}><Plus className="h-4 w-4" /> Nouveau</Link></CardHeader>
            {!quotes.data?.length ? <Empty icon={FilePlus}>Aucun devis.</Empty> : (
              <Table><tbody>{quotes.data.map((q) => (
                <Tr key={q.id}><Td><Link href={`/devis/${q.id}`} className="font-semibold text-slate-900 hover:underline">{q.number}</Link></Td>
                  <Td className="text-slate-500">{q.subject}</Td><Td className="whitespace-nowrap">{formatEUR(q.total_ht)} HT</Td><Td><StatusBadge status={q.status} /></Td></Tr>
              ))}</tbody></Table>
            )}
          </Card>
          <Card>
            <CardHeader><CardTitle>Factures</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                {owner && inv.some(sendable) && (
                  <ConfirmAction action={sendClientInvoicesAction.bind(null, c.id)} label="Envoyer…" variant="outline" size="sm"
                    title="Envoyer les factures par e-mail" description="Les factures cochées partent dans un seul e-mail, chacune en PDF. Rien ne change sur les factures (même numéro, même statut). Les brouillons ne sont pas proposés : ils se valident depuis leur fiche."
                    confirmLabel="Envoyer" reservedName={reservedName}
                    extra={<>
                      <fieldset className="space-y-2 rounded-lg border p-3 text-sm">
                        <legend className="px-1 text-xs font-bold uppercase tracking-wide text-slate-500">Factures à envoyer</legend>
                        {inv.filter(sendable).slice(0, 10).map((i) => { const rest = remainingOf({ ...i, number: i.number! }); return (
                          <label key={i.id} className="flex items-center gap-2">
                            <input type="checkbox" name="invoice" value={i.id} defaultChecked={rest > 0} />
                            <span className="font-semibold">{i.number}</span>
                            <span className="min-w-0 flex-1 truncate text-slate-500">{i.subject}</span>
                            <span className="whitespace-nowrap">{rest > 0 ? `${formatEUR(rest)} dus` : "payée"}</span>
                          </label>
                        ); })}
                      </fieldset>
                      <RecipientPicker recipients={recipients} defaultAll />
                    </>} />
                )}
                <Link href={`/factures/new?client=${c.id}`} className={cn(buttonVariants({ size: "sm" }))}><Plus className="h-4 w-4" /> Nouvelle</Link>
              </div>
            </CardHeader>
            {!inv.length ? <Empty icon={Receipt}>Aucune facture.</Empty> : (
              <Table><tbody>{inv.map((i) => (
                <Tr key={i.id}><Td><Link href={`/factures/${i.id}`} className="font-semibold text-slate-900 hover:underline">{i.number ?? "Brouillon"}</Link></Td>
                  <Td className="text-slate-500">{i.subject}</Td><Td className="whitespace-nowrap">{formatEUR(i.total_ttc)} TTC</Td><Td><StatusBadge status={i.status} />{(() => { const d = dueInfo(i.due_date, i.status); return d ? <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${d.tone === "red" ? "bg-red-100 text-red-800" : d.tone === "orange" ? "bg-orange-100 text-orange-800" : "bg-emerald-100 text-emerald-800"}`}>{d.label}</span> : null; })()}</Td></Tr>
              ))}</tbody></Table>
            )}
          </Card>
        </div>
      )}

      {tab === "historique" && (
        <Card>
          <CardHeader><CardTitle>Historique des échanges</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <form action={addInteractionAction.bind(null, c.id)} className="grid gap-3 sm:grid-cols-[11rem_1fr_auto] sm:items-end">
              <Field label="Type"><Select name="kind">{Object.entries(KIND).filter(([k]) => !["demande", "statut", "passage", "anomalie", "reclamation", "signature"].includes(k)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="Résumé"><Input name="summary" required placeholder="Ex. : appelé pour confirmer le passage de jeudi" /></Field>
              <Button><Plus className="h-5 w-5" /> Ajouter</Button>
            </form>
            {!timeline.length ? <Empty>Aucun échange enregistré.</Empty> : (
              <ul className="divide-y divide-slate-100 text-[15px]">
                {timeline.map((i) => (
                  <li key={i.id} className="flex items-start gap-4 py-3">
                    <span className="w-24 shrink-0 text-sm text-slate-400">{formatDate(i.date)}</span>
                    <span className="w-36 shrink-0 font-medium text-slate-700">{KIND[i.type] ?? i.type}</span>
                    <span className="flex-1 text-slate-800">{i.href ? <Link href={i.href} className="hover:underline">{i.texte}</Link> : i.texte}</span>
                    {interactions.data?.some((x) => x.id === i.id) && <ConfirmAction action={deleteInteractionAction.bind(null, i.id, c.id)} label="✕" variant="ghost" size="sm" className="text-slate-400 hover:text-red-600"
                      title="Supprimer cette ligne ?" description="La ligne est retirée de l'historique de ce client." confirmLabel="Supprimer" reservedName={reservedName} />}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
