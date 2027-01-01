import { Fragment } from "react";
import { ScrollView, Text, View } from "react-native";
import { addDays, JOB_TXT, type Plan } from "site/components/partenaire/planning";
import { El } from "./dom";
import { styleTexte, VARS, type Texte } from "./tw";

const L = 34, H = 44, NOM = 112, POINT: Record<string, string> = { ouverte: "#f97316", acceptee: "#004aad", a_verifier: "#8b5cf6", a_reprendre: "#dc2626", validee: "#10b981" };
const t = (x: Partial<Texte>) => styleTexte({ size: 12, weight: 500, lh: 1.3, ls: 0, color: VARS["--a-mute"]!, ...x });
const SEJOUR = "rgba(0,74,173,0.28)", BLOQUE = "rgba(102,112,133,0.35)";

/** Planning des logements : les noms restent à gauche, les jours défilent sous le doigt. Mêmes règles que le tableau du site. */
export function PlanningGrid({ plan }: { plan: Plan }) {
  const jours = Array.from({ length: plan.days }, (_, i) => addDays(plan.today, i));
  const corps = !plan.listings.length ? <El tag="p" p={{ className: "p-6 text-center text-sm text-muted-foreground", children: "Ajoutez un logement pour voir son planning." }} /> : (
    <View style={{ flexDirection: "row", padding: 12 }}>
      <View style={{ width: NOM, paddingTop: 36 }}>{plan.listings.map((l) => <View key={l.id} style={{ height: H, justifyContent: "center", borderTopWidth: 1, borderTopColor: VARS["--a-line"] }}><Text numberOfLines={2} allowFontScaling={false} style={t({ size: 13, weight: 700, color: VARS["--a-ink"] })}>{l.name}</Text></View>)}</View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          <View style={{ flexDirection: "row", height: 36 }}>{jours.map((d, i) => <View key={d} style={{ width: L, alignItems: "center" }}><Text allowFontScaling={false} style={t({ size: 11, color: i ? VARS["--a-mute"] : VARS["--a-pri"] })}>{"DLMMJVS"[new Date(`${d}T12:00:00Z`).getUTCDay()]}</Text><Text allowFontScaling={false} style={t({ size: 13, weight: i ? 500 : 800, color: i ? VARS["--a-mute"] : VARS["--a-pri"] })}>{d.slice(8)}</Text></View>)}</View>
          {plan.listings.map((l) => { const s = plan.stays.filter((x) => x.l === l.id && x.out > x.in); return (
            <View key={l.id} style={{ flexDirection: "row" }}>{jours.map((d) => {
              const occupe = s.some((x) => x.in < d && d < x.out), part = s.some((x) => x.out === d), arrive = s.some((x) => x.in === d), bloque = plan.blocks.some((b) => b.l === l.id && b.start <= d && d < b.end), job = plan.jobs.find((j) => j.l === l.id && j.date === d);
              const dit = [bloque && "dates bloquées", occupe && "séjour", part && "départ", arrive && "arrivée", job && `ménage ${JOB_TXT[job.status] ?? job.status}`].filter(Boolean).join(", ");
              return (
                <View key={d} accessible={!!dit} accessibilityLabel={dit ? `${l.name}, le ${Number(d.slice(8))} : ${dit}` : undefined} style={{ width: L, height: H, borderTopWidth: 1, borderTopColor: VARS["--a-line"], backgroundColor: bloque ? BLOQUE : occupe ? SEJOUR : undefined, alignItems: "center", justifyContent: "flex-end", paddingBottom: 6 }}>
                  {!bloque && !occupe && <Fragment>{part && <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: L / 2 - 1, backgroundColor: SEJOUR }} />}{arrive && <View style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: L / 2 - 1, backgroundColor: SEJOUR }} />}</Fragment>}
                  {job && <View style={{ width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: "#fff", backgroundColor: POINT[job.status] ?? "#94a3b8" }} />}
                </View>); })}</View>); })}
        </View>
      </ScrollView>
    </View>
  );
  const carre = (c: string) => <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: c }} />;
  return <El tag="div" p={{ className: "overflow-hidden rounded-2xl bg-card", children: [
    <El key="t" tag="h2" p={{ className: "a-simple px-5 pt-4 text-[15px] font-semibold text-foreground", children: `Planning des ${plan.days} prochains jours` }} />,
    <View key="c">{corps}</View>,
    <View key="l" style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4, paddingHorizontal: 16, paddingBottom: 14 }}>
      {[["Séjour", carre(SEJOUR)], ["Bloqué", carre(BLOQUE)], ...Object.entries(JOB_TXT).map(([k, v]) => [`Ménage ${v}`, <View key={k} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: POINT[k] }} />])].map(([n, x], i) => <View key={i} style={{ flexDirection: "row", alignItems: "center", columnGap: 5 }}>{x}<Text allowFontScaling={false} style={t({ size: 12 })}>{n}</Text></View>)}
    </View>] }} />;
}
