import { Text, View } from "react-native";
import { Empty, Card, Pill } from "../../components/ui";
import { Loader } from "../../components/list";
import { addDays, interventions, openInvoices, today } from "../../lib/data";
import { colors } from "../../lib/theme";

const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "—");

export default function Aujourdhui() {
  return (
    <Loader load={async () => { const d = today(); const [list, inv] = await Promise.all([interventions(d, addDays(d, 1)), openInvoices()]); return { d, list, inv }; }}>
      {({ d, list, inv }) => {
        const now = list.filter((i) => i.scheduled_date === d);
        const tomorrow = list.filter((i) => i.scheduled_date !== d);
        const late = inv.filter((i) => i.status === "en_retard");
        const lateSum = late.reduce((s, i) => s + i.total_ttc - (i.paid_amount ?? 0), 0);
        const openSum = inv.reduce((s, i) => s + i.total_ttc - (i.paid_amount ?? 0), 0);
        const row = (i: (typeof list)[number]) => (
          <Card key={i.id}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontWeight: "800", color: colors.navy, flex: 1 }}>{hhmm(i.start_time)} · {i.clients?.name ?? i.title}</Text>
              <Pill text={i.status === "realise" ? "Réalisé" : "Planifié"} tone={i.status === "realise" ? "ok" : "info"} />
            </View>
            <Text style={{ color: colors.text }}>{i.title}</Text>
            <Text style={{ color: colors.mute }}>{[i.assignee, i.site_address].filter(Boolean).join(" · ") || "Sans intervenant"}</Text>
          </Card>
        );
        return (
          <>
            <Card style={{ backgroundColor: late.length ? colors.badBg : colors.okBg }}>
              <Text style={{ fontWeight: "900", fontSize: 17, color: late.length ? colors.bad : colors.ok }}>{late.length ? `${late.length} facture${late.length > 1 ? "s" : ""} en retard · ${eur(lateSum)}` : "Aucune facture en retard"}</Text>
              <Text style={{ color: colors.text }}>Reste à encaisser : {eur(openSum)} sur {inv.length} facture{inv.length > 1 ? "s" : ""}.</Text>
            </Card>
            <Text style={{ fontWeight: "900", fontSize: 18, color: colors.navy, marginTop: 6 }}>Aujourd'hui ({now.length})</Text>
            {now.length ? now.map(row) : <Empty title="Rien de planifié aujourd'hui" />}
            {tomorrow.length ? <><Text style={{ fontWeight: "900", fontSize: 18, color: colors.navy, marginTop: 6 }}>Demain ({tomorrow.length})</Text>{tomorrow.map(row)}</> : null}
          </>
        );
      }}
    </Loader>
  );
}
