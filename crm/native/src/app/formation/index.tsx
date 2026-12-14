import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";
import { Button, Card, ErrorBox } from "../../components/ui";
import { MODULE_LIST, MODULES, TrainingState } from "../../lib/formation";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export default function Formation() {
  const { api } = useSession();
  const router = useRouter();
  const [t, setT] = useState<TrainingState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    if (!api) return;
    try { setT(await api.training()); setError(null); } catch (e) { setError((e as Error).message); }
  }, [api]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  if (!t) return error ? <ScrollView contentContainerStyle={{ padding: 16 }}><ErrorBox text={error} /></ScrollView> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.blue} />;
  const left = MODULE_LIST.filter((m) => !t.modules[m].passed).length;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load().finally(() => setRefreshing(false)); }} />}>
      <ErrorBox text={error} />
      <Card style={{ backgroundColor: t.certified_at ? colors.okBg : colors.card }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Ionicons name={t.certified_at ? "ribbon" : "lock-closed"} size={34} color={t.certified_at ? colors.ok : colors.blue} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: "900", color: t.certified_at ? colors.ok : colors.navy }}>{t.certified_at ? "Vous êtes certifié(e) ProClean" : "Ménages bloqués pour le moment"}</Text>
            <Text style={{ color: colors.mute }}>{t.certified_at ? `Certificat ${t.certificate_no} · note ${t.score} %` : left === MODULE_LIST.length ? `Réussissez les trois modules (${t.pass_mark} % minimum) pour accepter des ménages.` : `Plus que ${left} module${left > 1 ? "s" : ""} à réussir.`}</Text>
          </View>
        </View>
      </Card>
      {MODULE_LIST.map((m, i) => {
        const s = t.modules[m];
        return (
          <Card key={m}>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: s.passed ? colors.okBg : colors.bg, alignItems: "center", justifyContent: "center" }}>
                {s.passed ? <Ionicons name="checkmark" size={22} color={colors.ok} /> : <Text style={{ fontWeight: "900", color: colors.blue, fontSize: 17 }}>{i + 1}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "800", fontSize: 16, color: colors.navy }}>{MODULES[m].title}</Text>
                <Text style={{ color: colors.mute, fontSize: 13 }}>{s.passed ? `Réussi · meilleure note ${s.best} %` : s.attempts ? `Meilleure note ${s.best} % · ${t.pass_mark} % demandés` : `${s.questions} questions · ${t.pass_mark} % demandés`}</Text>
              </View>
            </View>
            <Button label="Le cours" kind="ghost" onPress={() => router.push({ pathname: "/formation/cours", params: { m } })} />
            <Button label="L'examen" onPress={() => router.push({ pathname: "/formation/examen", params: { m } })} />
          </Card>
        );
      })}
      <Text style={{ color: colors.mute, fontSize: 13 }}>Les ménages à Paris vont aux meilleures notes : {t.paris_min} % de moyenne minimum. Vous pouvez repasser un examen autant de fois que nécessaire.</Text>
    </ScrollView>
  );
}
