import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { Rewards } from "../../components/rewards";
import { Button, Card, ErrorBox, Pill } from "../../components/ui";
import { Overview } from "../../lib/api";
import { euro } from "../../lib/format";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

const Stat = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
  <Card style={{ flex: 1, padding: 14 }}>
    <Text style={{ color: colors.mute, fontSize: 12, fontWeight: "700" }}>{label}</Text>
    <Text style={{ color: tone ?? colors.navy, fontSize: 20, fontWeight: "900" }}>{value}</Text>
  </Card>
);

export default function Gains() {
  const { api } = useSession();
  const [ov, setOv] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!api) return;
    try { setOv(await api.overview()); setError(null); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [api]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const payout = async () => {
    if (!api) return;
    setBusy(true); setError(null);
    try { const r = await api.requestPayout(); Alert.alert("Demande envoyée", `${euro(r.amount)} — facture ${r.invoice_no}. Le virement est fait par l'équipe ProClean.`); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { setLoading(true); void load(); }} />}>
      <ErrorBox text={error} />
      {ov ? (
        <>
          <Rewards week={ov.week_jobs ?? 0} month={ov.month_jobs ?? 0} />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Stat label="AUJOURD'HUI" value={euro(ov.today_amount)} />
            <Stat label="CETTE SEMAINE" value={euro(ov.week_amount)} />
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Stat label="À PAYER" value={euro(ov.to_pay_amount)} tone={colors.ok} />
            <Stat label="EN COURS" value={euro(ov.pending_amount)} />
          </View>
          <Button label="Demander mon virement" onPress={() => void payout()} busy={busy} disabled={!(ov.to_pay_amount > 0)} />
          {!ov.has_iban ? <Text style={{ color: colors.warn }}>Ajoutez votre IBAN dans Profil pour demander un virement.</Text> : null}
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.navy, marginTop: 8 }}>Mes virements</Text>
          {ov.payouts.length === 0 ? <Text style={{ color: colors.mute }}>Aucun virement pour le moment.</Text> : ov.payouts.map((p, i) => (
            <Card key={i}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "800", color: colors.navy }}>{euro(p.amount)}</Text>
                <Pill text={p.status === "paye" ? "Payé" : "En cours"} tone={p.status === "paye" ? "ok" : "warn"} />
              </View>
              <Text style={{ color: colors.mute }}>{p.jobs} ménage{p.jobs > 1 ? "s" : ""} · du {p.period_start} au {p.period_end}</Text>
            </Card>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}
