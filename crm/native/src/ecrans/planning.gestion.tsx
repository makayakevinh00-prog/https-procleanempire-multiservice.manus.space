import { useEffect, useMemo, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Feuille } from "../natif/barre";
import { Appui, Bouton, C, Entre, Icone, ombre, Pastille, Puces, Rond, T, vibre } from "../natif/kit";
import { Complet, ecrire, numero, Rien, Scene, useAction } from "../natif/scene";
import { Tours } from "../natif/tours";
import { va } from "../pont/ecran";
import { createClient } from "../pont/gestion/supabase";
/* eslint-disable @typescript-eslint/no-require-imports */
const { addDays, isoWeekday, monthBounds, monthOf, parisToday } = require("site/lib/domain/dates") as { addDays: (d: string, n: number) => string; isoWeekday: (d: string) => number; monthBounds: (m: string) => { start: string; end: string }; monthOf: (d: string) => string; parisToday: () => string };
type Passage = { id: string; title: string; scheduled_date: string; start_time: string | null; duration_hours: number | null; site_address: string | null; assignee: string | null; staff_id: string | null; status: string; invoice_id: string | null; clients: { id: string; name: string; phone: string | null; is_reserved: boolean } | null };
type Donnees = { l: Passage[]; equipe: { id: string; full_name: string }[]; de: string; a: string; jour: string; auj: string };
const ESSAI = process.env.EXPO_PUBLIC_ESSAI === "1", JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"], lundi = (d: string) => addDays(d, 1 - isoWeekday(d));
const long = (d: string, o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => { const x = new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { ...o, timeZone: "UTC" }); return x.charAt(0).toUpperCase() + x.slice(1); };
const heure = (p: Passage) => (p.start_time ? String(p.start_time).slice(0, 5).replace(":", "h") : null);

/** Jour regardé en dernier : après une action, le planning revient dessus et non à aujourd'hui. */
let dernier: string | null = null;

/** Le planning : la semaine en relief, puis la journée choisie, passage par passage. Plusieurs semaines sont lues d'avance pour glisser sans attendre. */
export default async function Planning({ searchParams: q }: { searchParams: Record<string, string> }) {
  const auj = parisToday(), jour = /^\d{4}-\d{2}-\d{2}$/.test(q.jour ?? "") ? q.jour! : q.ok || q.error ? dernier ?? auj : auj, debut = monthBounds(monthOf(jour)).start, avant = addDays(lundi(jour), -14), de = debut < avant ? debut : avant, a = addDays(lundi(jour), 41);
  if (ESSAI) return <Vue d={demo(auj, de, a)} />;
  const sb = createClient(), [{ data, error }, { data: equipe }] = await Promise.all([
    sb.from("interventions").select("id, title, scheduled_date, start_time, duration_hours, site_address, assignee, staff_id, status, invoice_id, clients(id, name, phone, is_reserved)").gte("scheduled_date", de).lte("scheduled_date", a).order("scheduled_date").order("start_time", { nullsFirst: false }),
    sb.from("staff").select("id, full_name").eq("active", true).order("full_name")
  ]);
  if (error) throw new Error(error.message);
  return <Vue d={{ l: (data ?? []) as unknown as Passage[], equipe: equipe ?? [], de, a, jour, auj }} />;
}
function demo(auj: string, de: string, a: string): Donnees {
  const l = [0, 0, 1, 1, 1, 2, 4, 5].map((n, i): Passage => ({ id: `p${i}`, title: "Ménage", scheduled_date: addDays(auj, n), start_time: `${String(9 + (i % 3) * 3).padStart(2, "0")}:00`, duration_hours: 2, site_address: "1 rue de l'Essai, Paris", assignee: i < 2 || i % 2 ? "Sacha" : null, staff_id: null, status: i === 0 ? "realise" : "planifie", invoice_id: null, clients: { id: "c", name: ["Atelier Bleu", "Cabinet Horizon", "Conciergerie Lumière"][i % 3]!, phone: null, is_reserved: false } }));
  return { l, equipe: [], de, a, jour: auj, auj };
}

function Vue({ d }: { d: Donnees }) {
  const { width } = useWindowDimensions(), [jour, setJour] = useState(d.jour), [agent, setAgent] = useState(""), [vue, setVue] = useState<string | null>(null), { fait, occupe } = useAction();
  useEffect(() => setJour(d.jour), [d.jour]);
  useEffect(() => { dernier = jour; }, [jour]);
  const lun = lundi(jour), l = useMemo(() => d.l.filter((p) => !agent || (agent === "aucun" ? !p.staff_id && !p.assignee : p.staff_id === agent)), [d, agent]);
  const semaine = JOURS.map((_, i) => { const j = addDays(lun, i); return { j, l: l.filter((p) => p.scheduled_date === j && p.status !== "annule") }; });
  const duJour = l.filter((p) => p.scheduled_date === jour), heures = semaine.flatMap((s) => s.l).reduce((a, p) => a + Number(p.duration_hours ?? 0), 0), n = semaine.reduce((a, s) => a + s.l.length, 0);
  // Même règle que le bouton du site : les passages du mois déjà passés, encore « planifiés » et pas facturés.
  const mois = monthOf(jour), oublies = d.l.filter((p) => p.status === "planifie" && !p.invoice_id && monthOf(p.scheduled_date) === mois && p.scheduled_date <= d.auj).length;
  const aller = (j: string) => { vibre.cran(); if (lundi(j) < d.de || addDays(lundi(j), 6) > d.a) va(`/planning?jour=${j}`, true); else setJour(j); };
  const glisse = useSharedValue(0), st = useAnimatedStyle(() => ({ transform: [{ translateX: glisse.value }], opacity: 1 - Math.min(0.7, Math.abs(glisse.value) / width) }));
  const change = (s: number) => aller(addDays(jour, 7 * s));
  const geste = Gesture.Pan().activeOffsetX([-18, 18]).failOffsetY([-16, 16]).onUpdate((e) => { glisse.value = e.translationX * 0.6; }).onEnd((e) => {
    const s = e.translationX < -60 || e.velocityX < -700 ? 1 : e.translationX > 60 || e.velocityX > 700 ? -1 : 0;
    glisse.value = s ? withSequence(withTiming(-s * 70, { duration: 90 }), withTiming(s * 70, { duration: 0 }), withSpring(0, { damping: 18, stiffness: 170 })) : withSpring(0); if (s) runOnJS(change)(s);
  });
  const ouvert = d.l.find((p) => p.id === vue) ?? null, aujourdhui = lundi(d.auj) === lun;
  return (
    <Scene id="planning" lu={d} titre="Planning" sous={`${n} passage${n > 1 ? "s" : ""} cette semaine${heures ? ` · ${heures.toLocaleString("fr-FR")} h` : ""}`} plus={{ nom: "Ajouter un passage", href: "/planning?complet=1" }} haut={<>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, marginTop: 12 }}>
        <Rond nom="Semaine précédente" icone="ChevronLeft" c="#fff" fond="rgba(255,255,255,0.13)" onPress={() => change(-1)} />
        <View style={{ flex: 1 }}><Appui nom="Revenir à aujourd'hui" onPress={() => aller(d.auj)} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}><T s={15} w={600} c="#fff">{long(lun, { day: "numeric", month: "short" })} – {long(addDays(lun, 6), { day: "numeric", month: "short" })}</T>{!aujourdhui && <T s={12} w={600} c={C.pale}>Revenir à aujourd'hui</T>}</Appui></View>
        <Rond nom="Semaine suivante" icone="ChevronRight" c="#fff" fond="rgba(255,255,255,0.13)" onPress={() => change(1)} />
      </View>
      <GestureDetector gesture={geste}><Animated.View style={[{ paddingHorizontal: 12, marginTop: 4 }, st]}><Tours largeur={width - 24} h={112} choisi={isoWeekday(jour) - 1} onChoix={(i) => aller(addDays(lun, i))} l={semaine.map((s, i) => ({ nom: String(Number(s.j.slice(8))), haut: JOURS[i], v: s.l.length, lu: `${long(s.j)}, ${s.l.length} passage(s)` }))} /></Animated.View></GestureDetector>
    </>}>
      {d.equipe.length > 0 && <View style={{ marginTop: 16 }}><Puces choisi={agent} onChoix={setAgent} l={[{ k: "", t: "Toute l'équipe" }, ...d.equipe.map((e) => ({ k: e.id, t: e.full_name.split(" ")[0]! })), { k: "aucun", t: "Sans personne" }]} /></View>}
      {oublies > 0 && <Appui nom={`${oublies} passages passés à confirmer`} force={0.98} onPress={() => { if (!occupe) void fait("markPastDoneAction", [mois]); }} style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 22, backgroundColor: "#fff4e3", padding: 15, flexDirection: "row", alignItems: "center", gap: 12 }}><Icone nom="CheckCircle2" c="#b45309" t={22} /><T s={14} w={600} c="#7a3e06" style={{ flex: 1, lineHeight: 19 }}>{oublies} passage{oublies > 1 ? "s" : ""} du mois à confirmer. Tout marquer réalisé.</T></Appui>}
      <View style={{ paddingHorizontal: 22, marginTop: 20, marginBottom: 12, flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}><T s={21} w={700}>{jour === d.auj ? "Aujourd'hui" : long(jour)}</T><T s={14} c={C.gris}>{duJour.length ? `${duJour.filter((p) => p.status === "realise").length} sur ${duJour.length} faits` : ""}</T></View>
      {duJour.length ? <View key={jour + agent} style={{ paddingHorizontal: 16 }}>{duJour.map((p, i) => <Entre key={p.id} n={Math.min(i, 7)}><Ligne p={p} fin={i === duJour.length - 1} onPress={() => setVue(p.id)} coche={() => { if (!occupe && !p.invoice_id) { vibre.bravo(); void fait("setInterventionStatusAction", [p.id, p.status === "realise" ? "planifie" : "realise", monthOf(p.scheduled_date)]); } }} /></Entre>)}</View>
        : <Rien icone="CalendarPlus" t="Journée libre" s="Touchez le bouton + pour ajouter un passage." />}
      <Complet href="/planning?complet=1" t="Mois complet, ajout et facturation" />
      {ouvert && <Feuille ferme={() => setVue(null)}>{(part) => <Detail p={ouvert} part={part} fait={fait} />}</Feuille>}
    </Scene>
  );
}
function Ligne({ p, fin, onPress, coche }: { p: Passage; fin: boolean; onPress: () => void; coche: () => void }) {
  const ok = p.status === "realise", non = p.status === "annule", nom = p.clients?.name ?? p.title;
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ width: 46, alignItems: "center", paddingTop: 20 }}><T s={13} w={700} c={C.gris}>{heure(p) ?? "—"}</T>{!fin && <View style={{ flex: 1, width: 2, borderRadius: 2, backgroundColor: "#d8e1f0", marginTop: 8, marginBottom: -12 }} />}</View>
      <View style={[{ flex: 1, marginBottom: 12, backgroundColor: "#fff", borderRadius: 24, borderCurve: "continuous", flexDirection: "row", alignItems: "center", paddingRight: 12, opacity: non ? 0.5 : 1 }, ombre]}>
        <View style={{ flex: 1 }}><Appui nom={`${heure(p) ?? ""} ${nom}, ${ok ? "réalisé" : non ? "annulé" : "prévu"}`} force={0.98} onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, minHeight: 76 }}><Pastille nom={nom} t={44} /><View style={{ flex: 1 }}><T s={16} w={600} numberOfLines={1}>{nom}</T><T s={13} c={C.gris} numberOfLines={1} style={{ marginTop: 2 }}>{[non ? "Annulé" : p.title, p.duration_hours ? `${Number(p.duration_hours).toLocaleString("fr-FR")} h` : null].filter(Boolean).join(" · ")}</T><T s={13} w={500} c={p.assignee ? C.roi : "#b45309"} numberOfLines={1} style={{ marginTop: 2 }}>{p.assignee ?? "Personne n'est prévu"}</T></View></Appui></View>
        {!non && <Appui nom={p.invoice_id ? "Déjà facturé" : ok ? "Remettre au planning" : "Marquer réalisé"} force={0.8} onPress={p.invoice_id ? undefined : coche} style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: ok ? C.vert : "#fff", borderWidth: ok ? 0 : 2, borderColor: "#c9d4e6" }}><Icone nom="Check" c={ok ? "#fff" : "#9aa8bf"} t={21} e={3} /></Appui>}
      </View>
    </View>
  );
}
function Detail({ p, part, fait }: { p: Passage; part: (f: () => void) => void; fait: (a: string, args: unknown[]) => Promise<void> }) {
  const nom = p.clients?.name ?? p.title, tel = numero(p.clients?.phone), mois = monthOf(p.scheduled_date), etat = (s: string) => part(() => void fait("setInterventionStatusAction", [p.id, s, mois]));
  const texte = [`${p.title}, ${nom}`, `${long(p.scheduled_date)}${heure(p) ? ` à ${heure(p)}` : ""}${p.duration_hours ? ` (${Number(p.duration_hours).toLocaleString("fr-FR")} h)` : ""}`, p.site_address].filter(Boolean).join("\n");
  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8 }}><Pastille nom={nom} t={58} /><View style={{ flex: 1 }}><T s={19} w={700}>{nom}</T><T s={14} c={C.gris} style={{ marginTop: 2 }}>{long(p.scheduled_date)}{heure(p) ? `, ${heure(p)}` : ""}</T></View></View>
      <View style={{ backgroundColor: "#fff", borderRadius: 24, padding: 16, gap: 11, marginBottom: 4 }}>{([["ClipboardList", p.title], ["Users", p.assignee ?? "Personne n'est prévu"], ["MapPin", p.site_address ?? "Adresse non renseignée"]] as const).map(([i, t]) => <View key={i} style={{ flexDirection: "row", gap: 11, alignItems: "center" }}><Icone nom={i} c={C.vif} t={19} /><T s={15} style={{ flex: 1, lineHeight: 21 }}>{t}</T></View>)}</View>
      <Bouton t="Ouvrir la mission" icone="ClipboardList" onPress={() => part(() => va(`/missions/${p.id}`))} />
      {p.site_address && <Bouton genre="doux" icone="Navigation" t="Itinéraire" onPress={() => part(() => va(`https://maps.apple.com/?daddr=${encodeURIComponent(p.site_address!)}`))} />}
      <Bouton genre="doux" icone="MessageCircle" t="Envoyer ce passage dans Messages" onPress={() => part(() => ecrire(null, texte))} />
      {tel && !p.clients?.is_reserved && <Bouton genre="doux" icone="Phone" t="Appeler le client" onPress={() => part(() => va(`tel:${tel}`))} />}
      {!p.invoice_id && <>{p.status !== "realise" && <Bouton genre="doux" icone="Check" t="Marquer réalisé" onPress={() => etat("realise")} />}{p.status !== "planifie" && <Bouton genre="doux" icone="RotateCcw" t="Remettre au planning" onPress={() => etat("planifie")} />}{p.status !== "annule" && <Bouton genre="rouge" icone="X" t="Annuler ce passage" onPress={() => etat("annule")} />}<Bouton genre="rouge" icone="Trash2" t="Supprimer" onPress={() => part(() => void fait("deleteInterventionAction", [p.id, mois]))} /></>}
    </View>
  );
}
