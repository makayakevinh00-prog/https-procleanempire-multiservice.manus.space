import { useMemo, useState } from "react";
import { TextInput, useWindowDimensions, View } from "react-native";
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { Appui, C, Compte, Entre, eur, Icone, Nuit, ombre, Pastille, Puces, Rond, T, Verre, vibre } from "../natif/kit";
import { ecrire, numero, Rien, Scene } from "../natif/scene";
import { va } from "../pont/ecran";
import { createClient } from "../pont/gestion/supabase";
/* eslint-disable @typescript-eslint/no-require-imports */
const { isOwner } = require("site/lib/auth") as { isOwner: () => Promise<boolean> };
const { PIPELINE_LABEL } = require("site/lib/request-type") as { PIPELINE_LABEL: Record<string, string> };
type Client = { id: string; name: string; kind: string | null; city: string | null; email: string | null; phone: string | null; status: string; pipeline: string | null; is_reserved: boolean };
type Donnees = { l: Client[]; an: Map<string, number>; mails: Map<string, number>; filtre: string };
const ESSAI = process.env.EXPO_PUBLIC_ESSAI === "1";

/** Les clients : les plus importants en cartes, tous les autres en liste, l'appel et Messages sous le doigt. */
export default async function Clients({ searchParams: q }: { searchParams: Record<string, string> }) {
  const filtre = q.etape === "archives" ? "archives" : q.filtre === "sans_email" ? "sans_email" : "actifs";
  if (ESSAI) return <Vue d={demo()} />;
  const sb = createClient(), depuis = new Date(); depuis.setUTCFullYear(depuis.getUTCFullYear() - 1);
  const patron = await isOwner();
  const [c, f, m] = await Promise.all([
    sb.from("clients").select("id, name, kind, city, email, phone, status, pipeline, is_reserved").order("name"),
    sb.from("invoices").select("client_id, total_ht").not("status", "in", "(brouillon,annule)").gte("issue_date", depuis.toISOString().slice(0, 10)),
    patron ? sb.from("jarvis_actions").select("payload").eq("kind", "send_email").eq("status", "proposed") : Promise.resolve({ data: [] })
  ]);
  if (c.error) throw new Error(c.error.message);
  const an = new Map<string, number>(), mails = new Map<string, number>();
  for (const i of (f.data ?? []) as any[]) an.set(i.client_id, (an.get(i.client_id) ?? 0) + Number(i.total_ht ?? 0));
  for (const a of (m.data ?? []) as any[]) if (a.payload?.client_id && a.payload?.subject) mails.set(a.payload.client_id, (mails.get(a.payload.client_id) ?? 0) + 1);
  return <Vue d={{ l: (c.data ?? []) as Client[], an, mails, filtre }} />;
}
function demo(): Donnees {
  const l = ["Atelier Bleu", "Boutique Olivier", "Cabinet Horizon", "Conciergerie Lumière", "Résidence des Tilleuls"].map((name, i): Client => ({ id: `c${i}`, name, kind: "entreprise", city: "Paris", email: "essai@example.invalid", phone: "0100000000", status: "actif", pipeline: null, is_reserved: false }));
  return { l, an: new Map(l.map((c, i) => [c.id, 9000 - i * 1500])), mails: new Map(), filtre: "actifs" };
}

const simple = (t: string | null) => (t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function Vue({ d }: { d: Donnees }) {
  const { width } = useWindowDimensions(), [vue, setVue] = useState(d.filtre), [q, setQ] = useState("");
  const actifs = useMemo(() => d.l.filter((c) => c.status === "actif"), [d]), archives = useMemo(() => d.l.filter((c) => c.status === "inactif"), [d]), prospects = d.l.filter((c) => c.status === "prospect").length;
  const forts = useMemo(() => actifs.filter((c) => (d.an.get(c.id) ?? 0) > 0).sort((a, b) => d.an.get(b.id)! - d.an.get(a.id)!).slice(0, 6), [actifs, d]);
  const s = simple(q.trim()), base = vue === "archives" ? archives : vue === "sans_email" ? actifs.filter((c) => !c.email) : actifs;
  const vus = s ? d.l.filter((c) => c.status !== "prospect" && [c.name, c.city, c.email, c.phone].some((v) => simple(v).includes(s))) : base;
  const groupes = vus.reduce<[string, Client[]][]>((g, c) => { const k = simple(c.name).charAt(0).toUpperCase(), x = /[A-Z]/.test(k) ? k : "#", f = g.find((y) => y[0] === x); if (f) f[1].push(c); else g.push([x, [c]]); return g; }, []);
  const sansMail = actifs.filter((c) => !c.email).length, mails = [...d.mails.values()].reduce((a, b) => a + b, 0);
  return (
    <Scene id="clients" lu={d} titre="Clients" sous={`${actifs.length} actif${actifs.length > 1 ? "s" : ""} · ${prospects} à convaincre`} plus={{ nom: "Nouveau client", href: "/clients/new" }} haut={<>
      <View style={{ paddingHorizontal: 16, marginTop: 16 }}><Verre sombre style={{ borderRadius: 20, height: 50, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, gap: 10 }}>
        <Icone nom="Search" c="#fff" t={19} /><TextInput value={q} onChangeText={setQ} placeholder="Nom, ville, téléphone" placeholderTextColor="rgba(255,255,255,0.72)" accessibilityLabel="Chercher un client" autoCorrect={false} returnKeyType="search" style={[{ flex: 1, height: 50, color: "#fff", fontFamily: "Inter_500Medium", fontSize: 16 }, { outlineStyle: "none" } as object]} />
        {q ? <Appui nom="Effacer" onPress={() => setQ("")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -12 }}><Icone nom="X" c="#fff" t={18} /></Appui> : null}
      </Verre></View>
      {!s && vue === "actifs" && forts.length > 0 ? <Portefeuille l={forts} an={d.an} largeur={width} /> : null}
    </>}>
      <View style={{ marginTop: 16 }}><Puces choisi={vue} onChoix={(k) => (k === "prospects" ? va("/prospection") : setVue(k))} l={[{ k: "actifs", t: "Actifs", n: actifs.length }, { k: "archives", t: "Archivés", n: archives.length }, ...(sansMail ? [{ k: "sans_email", t: "Sans e-mail", n: sansMail }] : []), { k: "prospects", t: "Prospects", n: prospects }]} /></View>
      {mails > 0 && !s ? <View style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 20, backgroundColor: "#fff4e3", padding: 15, flexDirection: "row", gap: 11, alignItems: "center" }}><Icone nom="Mail" c="#b45309" t={20} /><T s={14} w={500} c="#7a3e06" style={{ flex: 1, lineHeight: 19 }}>{mails} e-mail{mails > 1 ? "s" : ""} préparé{mails > 1 ? "s" : ""}, à relire et à envoyer depuis le site.</T></View> : null}
      {!vus.length ? <Rien icone="Users" t={s ? "Personne à ce nom" : "Aucun client ici"} s={s ? "Essayez une ville ou un numéro." : undefined} /> : groupes.map(([k, l], g) => (
        <Entre key={k} n={Math.min(g, 6)} style={{ marginTop: 18, paddingHorizontal: 16 }}>
          <T s={14} w={700} c={C.gris} style={{ marginLeft: 8, marginBottom: 7 }}>{k}</T>
          <View style={[{ backgroundColor: "#fff", borderRadius: 24, borderCurve: "continuous" }, ombre]}>{l.map((c, i) => <Ligne key={c.id} c={c} fin={i === l.length - 1} mails={d.mails.get(c.id) ?? 0} />)}</View>
        </Entre>
      ))}
    </Scene>
  );
}
function Ligne({ c, fin, mails }: { c: Client; fin: boolean; mails: number }) {
  const tel = numero(c.phone), sous = [c.pipeline ? PIPELINE_LABEL[c.pipeline] : null, c.city].filter(Boolean).join(" · ");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 14, paddingRight: 12, gap: 8 }}>
      <View style={{ flex: 1 }}><Appui role="link" force={0.98} nom={`${c.name}${c.is_reserved ? ", contact réservé" : ""}`} onPress={() => va(`/clients/${c.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 13, minHeight: 72 }}>
        <Pastille nom={c.name} /><View style={{ flex: 1 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><T s={16} w={600} numberOfLines={1} style={{ flexShrink: 1 }}>{c.name}</T>{c.is_reserved && <Icone nom="Lock" t={14} c={C.rouge} />}{mails > 0 && <View style={{ width: 8, height: 8, borderRadius: 8, backgroundColor: C.ambre }} />}</View>{sous ? <T s={13} c={C.gris} numberOfLines={1} style={{ marginTop: 2 }}>{sous}</T> : null}</View>
      </Appui></View>
      {tel && <><Rond nom={`Appeler ${c.name}`} icone="Phone" onPress={() => va(`tel:${tel}`)} c={C.vert} fond="#e7f7ee" /><Rond nom={`Écrire à ${c.name} dans Messages`} icone="MessageCircle" onPress={() => ecrire(tel)} /></>}
      {!fin && <View style={{ position: "absolute", left: 73, right: 0, bottom: 0, height: 1, backgroundColor: "#eef1f6" }} />}
    </View>
  );
}
/** Les clients qui comptent le plus, en cartes que l'on fait tourner. */
function Portefeuille({ l, an, largeur }: { l: Client[]; an: Map<string, number>; largeur: number }) {
  const carte = Math.min(300, largeur * 0.74), pas = carte + 14, x = useSharedValue(0), on = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  return (
    <Animated.ScrollView horizontal onScroll={on} scrollEventThrottle={16} snapToInterval={pas} decelerationRate="fast" showsHorizontalScrollIndicator={false} onMomentumScrollEnd={() => vibre.cran()} contentContainerStyle={{ paddingHorizontal: (largeur - carte) / 2, gap: 14, paddingVertical: 18 }}>
      {l.map((c, i) => <Carte3D key={c.id} c={c} v={an.get(c.id)!} i={i} x={x} pas={pas} l={carte} />)}
    </Animated.ScrollView>
  );
}
function Carte3D({ c, v, i, x, pas, l }: { c: Client; v: number; i: number; x: SharedValue<number>; pas: number; l: number }) {
  const st = useAnimatedStyle(() => { const d = x.value / pas - i; return { transform: [{ perspective: 760 }, { rotateY: `${interpolate(d, [-1, 0, 1], [-26, 0, 26], "clamp")}deg` }, { scale: interpolate(Math.abs(d), [0, 1], [1, 0.88], "clamp") }] }; });
  return (
    <Animated.View style={[{ width: l, borderRadius: 26, borderCurve: "continuous", backgroundColor: "#fff" }, ombre, { shadowOpacity: 0.3 }, st]}><Appui role="link" nom={`${c.name}, ${eur(v)} facturés sur douze mois`} onPress={() => va(`/clients/${c.id}`)} style={{ padding: 18, height: 158, justifyContent: "space-between", borderRadius: 26, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Pastille nom={c.name} t={44} /><View style={{ flex: 1 }}><T s={16} w={700} numberOfLines={1}>{c.name}</T><T s={13} c={C.gris} numberOfLines={1}>{c.city ?? "Client actif"}</T></View><View style={{ width: 30, height: 30, borderRadius: 30, overflow: "hidden", alignItems: "center", justifyContent: "center" }}><Nuit id={`n${i}`} /><T s={13} w={700} c="#fff" maxFontSizeMultiplier={1}>{i + 1}</T></View></View>
      <View><T s={12} c={C.gris}>Facturé sur 12 mois, HT</T><Compte v={v} s={30} w={700} style={{ marginTop: 1 }} /></View>
    </Appui></Animated.View>
  );
}
