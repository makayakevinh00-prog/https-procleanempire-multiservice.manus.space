import { Linking, Text, View } from "react-native";
import { Button, Card, Empty, Pill } from "../../components/ui";
import { Loader } from "../../components/list";
import { openInvoices } from "../../lib/data";
import { colors } from "../../lib/theme";

const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);
const day = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }) : "—");

export default function Factures() {
  return (
    <Loader load={openInvoices}>
      {(list) => list.length === 0 ? <Empty title="Tout est encaissé" /> : <>{list.map((i) => {
        const left = i.total_ttc - (i.paid_amount ?? 0);
        const late = i.status === "en_retard";
        return (
          <Card key={i.id}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontWeight: "800", color: colors.navy, flex: 1 }}>{i.clients?.name ?? "Client"}</Text>
              <Pill text={late ? "En retard" : "Envoyée"} tone={late ? "bad" : "warn"} />
            </View>
            <Text style={{ color: colors.text }}>{i.number ?? "Sans numéro"} · échéance {day(i.due_date)}{i.reminder_count ? ` · ${i.reminder_count} relance(s)` : ""}</Text>
            <Text style={{ fontWeight: "900", fontSize: 18, color: late ? colors.bad : colors.navy }}>{eur(left)}</Text>
            {i.clients?.phone ? <Button label="Appeler" kind="ghost" onPress={() => void Linking.openURL(`tel:${i.clients?.phone}`)} /> : null}
          </Card>
        );
      })}</>}
    </Loader>
  );
}
