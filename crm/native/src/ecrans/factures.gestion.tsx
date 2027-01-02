import { useEffect, useMemo, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Feuille } from "../natif/barre";
import { Appui, Bouton, C, Compte, Entre, Icone, ombre, Pastille, Puces, T } from "../natif/kit";
import { Complet, ecrire, numero, Rien, Scene, useAction } from "../natif/scene";
import { Tours } from "../natif/tours";
import { va } from "../pont/ecran";
import { Formulaire } from "../pont/formulaire";
import { createClient } from "../pont/gestion/supabase";
/* eslint-disable @typescript-eslint/no-require-imports */
type Facture = { id: string; number: string | null; status: string; subject: string | null; billing_month: string | null; sent_at: string | null; issue_date: string | null; due_date: string | null; total_ht: number; total_ttc: number; paid_amount: number | null; reminder_count: number | null; activity: string | null; client_id: string; clients: { id: string; name: string; phone: string | null; is_reserved: boolean } };
const { ECHEANCES, caseEcheance, filtresFactures, resteDu, totauxFactures } = require("site/lib/factures-liste") as typeof import("../../../src/lib/factures-liste");
const { dueInfo, formatDate, formatEUR } = require("site/lib/utils") as { dueInfo: (d: string | null, s: string) => { label: string; tone: string } | null; formatDate: (d: string | null) => string; formatEUR: (n: number) => string };
const { parisToday } = require("site/lib/domain/dates") as { parisToday: () => string };
const { ACTIVITIES, invoiceActivity, isActivity } = require("site/lib/domain/activity") as { ACTIVITIES: { key: string; label: string }[]; invoiceActivity: (i: { activity: string | null; clientId: string }, m: unknown) => string; isActivity: (x: unknown) => boolean };
const { loadActivityModel } = require("site/lib/activity-data") as { loadActivityModel: (sb: unknown) => Promise<{ byClient: unknown }> };
type Donnees = { l: (Facture & { famille: string })[]; ouvertes: Map<string, string>; statut: string; famille: string; jour: string };
const ESSAI = process.env.EXPO_PUBLIC_ESSAI === "1";

/** Les factures : ce qui doit rentrer et quand, puis chaque facture avec son parcours. Mêmes règles que le site (lib/factures-liste). */
export default async function Factures({ searchParams: q }: { searchParams: Record<string, string> }) {
  if (ESSAI) return <Vue d={demo()} />;
  const sb = createClient(), retards = Promise.resolve(sb.rpc("refresh_overdue"));
  const [{ data, error }, modele, { data: lus }] = await Promise.all([
    retards.then(() => sb.from("invoices").select("*, clients(id, name, phone, is_reserved)").order("created_at", { ascending: false })), loadActivityModel(sb),
    sb.from("email_opens").select("entity_id, first_opened_at").eq("entity", "invoice").not("first_opened_at", "is", null)
  ]);
  if (error) throw new Error(error.message);
  const ouvertes = new Map<string, string>();
  for (const o of (lus ?? []) as any[]) { const a = ouvertes.get(o.entity_id); if (!a || o.first_opened_at < a) ouvertes.set(o.entity_id, o.first_opened_at); }
  const l = ((data ?? []) as Facture[]).map((i) => ({ ...i, famille: invoiceActivity({ activity: isActivity(i.activity) ? i.activity : null, clientId: i.client_id }, modele.byClient) }));
  return <Vue d={{ l, ouvertes, statut: q.statut ?? "", famille: isActivity(q.famille) ? q.famille! : "", jour: parisToday() }} />;
}
function demo(): Donnees {
  const jour = parisToday(), dans = (n: number) => new Date(Date.parse(jour) + n * 86_400_000).toISOString().slice(0, 10);
  const l = [-6, 4, 12, 25, 48, 3].map((n, i) => ({ id: `f${i}`, number: `F-2026-0${41 + i}`, status: n < 0 ? "en_retard" : i === 5 ? "paye" : "envoye", subject: "Entretien", billing_month: null, sent_at: jour, issue_date: jour, due_date: dans(n), total_ht: 400 + i * 150, total_ttc: 480 + i * 180, paid_amount: i === 5 ? 1380 : 0, reminder_count: 0, activity: null, client_id: "c", famille: "", clients: { id: "c", name: ["Atelier Bleu", "Cabinet Horizon", "Conciergerie Lumière"][i % 3]!, phone: null, is_reserved: false } }));
  return { l, ouvertes: new Map(), statut: "", famille: "", jour };
}

const ETAT: Record<string, [string, string, string]> = { brouillon: ["Brouillon", "#6941c6", "#f1ecfd"], envoye: ["Émise", C.roi, C.doux], en_retard: ["En retard", C.rouge, "#fdecea"], paye: ["Payée", "#0b7a3c", "#e7f7ee"], annule: ["Annulée", C.gris, "#eef1f6"] };
const FILTRES: [string, string][] = [["", "Toutes"], ["a_valider", "À valider"], ["a_envoyer", "À envoyer"], ["envoye", "Émises"], ["en_retard", "En retard"], ["ce_mois", "Ce mois"], ["paye", "Payées"], ["annule", "Annulées"]];
function Vue({ d }: { d: Donnees }) {
  const { width } = useWindowDimensions(), [statut, setStatut] = useState(d.statut in filtresFactures() ? d.statut : ""), [fam, setFam] = useState(d.famille), [tour, setTour] = useState<number | null>(null), [vue, setVue] = useState<string | null>(null), [n, setN] = useState(25);
  useEffect(() => { setStatut(d.statut in filtresFactures() ? d.statut : ""); setTour(null); }, [d.statut]);
  const f = useMemo(() => filtresFactures(), []), l = useMemo(() => d.l.filter((i) => !fam || i.famille === fam), [d, fam]), t = useMemo(() => totauxFactures(l), [l]);
  const cases = useMemo(() => { const c = ECHEANCES.map(() => ({ v: 0, n: 0 })); for (const i of t.ouvertes) { const k = caseEcheance(i, d.jour)!; c[k]!.v += resteDu(i); c[k]!.n++; } return c; }, [t, d.jour]);
  const choix = tour != null ? l.filter((i) => caseEcheance(i, d.jour) === tour) : statut ? l.filter(f[statut]!) : l, ouverte = d.l.find((i) => i.id === vue) ?? null;
  const familles = ACTIVITIES.filter((a) => d.l.some((i) => i.famille === a.key));
  return (
    <Scene id="factures" lu={d} titre="Factures" sous={t.enRetard > 0 ? `${formatEUR(t.enRetard)} en retard` : "Rien en retard"} plus={{ nom: "Nouvelle facture", href: "/factures/new" }} haut={<>
      <Entre n={1} style={{ paddingHorizontal: 22, marginTop: 16 }}><T s={13} w={600} c={C.pale}>À encaisser, TTC</T><Compte v={t.aEncaisser} s={44} w={700} c="#fff" style={{ marginTop: 1 }} /></Entre>
      <Entre n={2} style={{ paddingHorizontal: 16 }}><Tours largeur={width - 32} h={124} choisi={tour} onChoix={(i) => { setStatut(""); setN(25); setTour(tour === i ? null : i); }} l={cases.map((c, i) => ({ nom: ECHEANCES[i]!, haut: c.n ? `${Math.round(c.v).toLocaleString("fr-FR")} €` : "—", v: c.v, rouge: i === 0, lu: `${ECHEANCES[i]}, ${c.n} facture(s), ${formatEUR(c.v)}` }))} /></Entre>
    </>}>
      <Entre n={3} style={{ flexDirection: "row", gap: 12, paddingHorizontal: 16, marginTop: 16 }}>
        <Petit t="Facturé ce mois, HT" v={t.factureMois} onPress={() => { setTour(null); setStatut("ce_mois"); }} /><Petit t="À valider, HT" v={t.brouillonsHt} s={`${t.brouillons.length} brouillon${t.brouillons.length > 1 ? "s" : ""}`} onPress={() => { setTour(null); setStatut("a_valider"); }} />
      </Entre>
      <View style={{ marginTop: 16, gap: 8 }}>
        <Puces choisi={tour == null ? statut : "-"} onChoix={(k) => { setTour(null); setN(25); setStatut(k); }} l={FILTRES.map(([k, x]) => ({ k, t: x, n: k ? l.filter(f[k]!).length : l.length })).filter((x) => !x.k || x.n || x.k === statut)} />
        {familles.length > 1 && <Puces choisi={fam} onChoix={setFam} l={[{ k: "", t: "Toutes activités" }, ...familles.map((a) => ({ k: a.key, t: a.label }))]} />}
      </View>
      <View style={{ paddingHorizontal: 16, marginTop: 14, gap: 10 }}>
        {choix.slice(0, n).map((i, k) => <Entre key={i.id} n={Math.min(k, 7)}><Ticket i={i} lue={d.ouvertes.has(i.id)} onPress={() => setVue(i.id)} /></Entre>)}
        {choix.length > n && <Bouton genre="doux" t={`Voir la suite (${choix.length - n})`} onPress={() => setN(n + 40)} />}
      </View>
      {!choix.length && <Rien icone="Receipt" t="Aucune facture ici" />}
      <Complet href="/factures?complet=1" t="Ouvrir la liste complète" />
      {ouverte && <Feuille ferme={() => setVue(null)}>{(part) => <Detail i={ouverte} lue={d.ouvertes.get(ouverte.id)} part={part} />}</Feuille>}
    </Scene>
  );
}
const Petit = ({ t, v, s, onPress }: { t: string; v: number; s?: string; onPress: () => void }) => <View style={{ flex: 1 }}><Appui nom={`${t}, ${formatEUR(v)}`} onPress={onPress} style={[{ backgroundColor: "#fff", borderRadius: 24, borderCurve: "continuous", padding: 16, minHeight: 92 }, ombre]}><T s={13} c={C.gris}>{t}</T><Compte v={v} s={22} w={700} style={{ marginTop: 3 }} />{s ? <T s={12} c={C.gris} style={{ marginTop: 2 }}>{s}</T> : null}</Appui></View>;
const Etat = ({ s }: { s: string }) => { const [t, c, f] = ETAT[s] ?? [s, C.gris, C.doux]; return <View style={{ borderRadius: 12, backgroundColor: f, paddingHorizontal: 9, paddingVertical: 4 }}><T s={12} w={600} c={c}>{t}</T></View>; };
function Ticket({ i, lue, onPress }: { i: Facture; lue: boolean; onPress: () => void }) {
  const e = dueInfo(i.due_date, i.status), paye = i.total_ttc > 0 ? Math.min(1, Number(i.paid_amount ?? 0) / Number(i.total_ttc)) : 0;
  return (
    <Appui nom={`${i.clients.name}, ${i.number ?? "brouillon"}, ${formatEUR(i.total_ttc)}, ${ETAT[i.status]?.[0] ?? i.status}`} force={0.98} onPress={onPress} style={[{ backgroundColor: "#fff", borderRadius: 24, borderCurve: "continuous", padding: 15 }, ombre]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
        <Pastille nom={i.clients.name} /><View style={{ flex: 1 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><T s={16} w={600} numberOfLines={1} style={{ flexShrink: 1 }}>{i.clients.name}</T>{i.clients.is_reserved && <Icone nom="Lock" t={14} c={C.rouge} />}</View><T s={13} c={e?.tone === "red" ? C.rouge : C.gris} numberOfLines={1} style={{ marginTop: 2 }}>{i.number ?? "Pas encore de numéro"}{e ? ` · ${e.label}` : ""}</T></View>
        <View style={{ alignItems: "flex-end", gap: 5 }}><T s={16} w={700}>{formatEUR(i.total_ttc)}</T><Etat s={i.status} /></View>
      </View>
      {(paye > 0 && paye < 1) || (lue && i.status !== "paye") ? <View style={{ marginTop: 11, gap: 6 }}>{paye > 0 && paye < 1 && <View style={{ height: 5, borderRadius: 5, backgroundColor: C.doux }}><View style={{ height: 5, borderRadius: 5, width: `${paye * 100}%`, backgroundColor: C.vert }} /></View>}<T s={12} c={C.gris}>{[paye > 0 && paye < 1 ? `${formatEUR(Number(i.paid_amount))} déjà reçus` : null, lue && i.status !== "paye" ? "Le client l'a ouverte" : null].filter(Boolean).join(" · ")}</T></View> : null}
    </Appui>
  );
}
function Detail({ i, lue, part }: { i: Facture; lue?: string; part: (f: () => void) => void }) {
  const { fait } = useAction(), vivante = ["envoye", "en_retard"].includes(i.status), tel = numero(i.clients.phone);
  const pas: [string, string | null, boolean][] = [["Créée", i.issue_date ? formatDate(i.issue_date) : null, true], ["Envoyée", i.sent_at ? formatDate(i.sent_at) : null, !!i.sent_at], ["Ouverte", lue ? formatDate(lue) : null, !!lue || i.status === "paye"], ["Payée", null, i.status === "paye"]];
  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }}>
      <View style={{ alignItems: "center", paddingVertical: 8 }}><Pastille nom={i.clients.name} t={58} /><T s={18} w={700} a="center" style={{ marginTop: 10 }}>{i.clients.name}</T><T s={14} c={C.gris} a="center">{i.number ?? "Brouillon"}{i.subject ? ` · ${i.subject}` : ""}</T><T s={38} w={700} style={{ marginTop: 6 }}>{formatEUR(i.total_ttc)}</T>{vivante && <T s={14} c={C.gris}>Reste {formatEUR(resteDu(i))}{i.due_date ? `, pour le ${formatDate(i.due_date)}` : ""}</T>}</View>
      {i.status !== "brouillon" && i.status !== "annule" && <View style={{ flexDirection: "row", backgroundColor: "#fff", borderRadius: 24, paddingVertical: 16, marginBottom: 6 }}>{pas.map(([t, quand, ok], k) => <View key={t} style={{ flex: 1, alignItems: "center" }}>{k > 0 && <View style={{ position: "absolute", top: 13, right: "50%", width: "100%", height: 3, backgroundColor: ok ? C.vert : C.doux }} />}<View style={{ width: 28, height: 28, borderRadius: 28, backgroundColor: ok ? C.vert : C.doux, alignItems: "center", justifyContent: "center" }}>{ok && <Icone nom="Check" c="#fff" t={15} e={3} />}</View><T s={12} w={600} style={{ marginTop: 6 }}>{t}</T><T s={11} c={C.gris}>{quand ?? " "}</T></View>)}</View>}
      <Bouton t={i.status === "brouillon" ? "Relire et valider" : "Ouvrir la facture"} icone="Receipt" onPress={() => part(() => va(`/factures/${i.id}`))} />
      {i.number && i.status !== "brouillon" && <Bouton genre="doux" icone="FileText" t="Voir ou partager le PDF" onPress={() => part(() => va(`/api/factures/${i.id}/pdf`))} />}
      {vivante && !i.clients.is_reserved && <Bouton genre="doux" icone="CheckCircle2" t="Enregistrer comme payée" onPress={() => part(() => { const fd = new Formulaire(); fd.append("back", "/factures"); void fait("markInvoicePaidAction", [i.id, fd]); })} />}
      {tel && !i.clients.is_reserved && <Bouton genre="doux" icone="MessageCircle" t="Écrire dans Messages" onPress={() => part(() => ecrire(tel))} />}
      <Bouton genre="doux" icone="Users" t="Fiche du client" onPress={() => part(() => va(`/clients/${i.clients.id}`))} />
    </View>
  );
}
