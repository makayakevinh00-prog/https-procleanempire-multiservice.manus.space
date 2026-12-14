import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card, Empty, ErrorBox, Pill } from "../../components/ui";
import { MyJob } from "../../lib/api";
import { dayLabel, euro, hhmm } from "../../lib/format";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export const statusPill = (j: MyJob) => {
  if (j.status === "validee") return { text: "Validé", tone: "ok" as const };
  if (j.status === "a_verifier") return { text: "En vérification", tone: "warn" as const };
  if (j.status === "a_reprendre") return { text: "À reprendre", tone: "bad" as const };
  if (j.arrived_at) return { text: "Sur place", tone: "info" as const };
  return { text: "Accepté", tone: "info" as const };
};

export default function Missions() {
  const { api } = useSession();
  const router = useRouter();
  const [jobs, setJobs] = useState<MyJob[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!api) return;
    try { setJobs((await api.myJobs()).jobs ?? []); setError(null); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [api]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const todo = jobs.filter((j) => ["acceptee", "a_reprendre", "a_verifier"].includes(j.status));
  return (
    <FlatList
      data={todo}
      keyExtractor={(j) => j.id}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { setLoading(true); void load(); }} />}
      ListHeaderComponent={<ErrorBox text={error} />}
      ListEmptyComponent={!loading ? <Empty title="Aucun ménage à venir" hint="Ouvrez l'onglet Disponibles pour en accepter un." /> : undefined}
      renderItem={({ item: j }) => {
        const p = statusPill(j);
        return (
          <Pressable onPress={() => router.push({ pathname: "/mission/[id]", params: { id: j.id } })}>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontWeight: "800", color: colors.navy, fontSize: 17 }}>{dayLabel(j.date)}</Text>
                <Pill text={p.text} tone={p.tone} />
              </View>
              <Text style={{ color: colors.text, fontSize: 15 }}>{j.title}</Text>
              <Text style={{ color: colors.mute }}>{hhmm(j.window_start)} – {hhmm(j.window_end)} · {j.city ?? ""}</Text>
              <Text style={{ color: colors.ok, fontWeight: "800" }}>{euro(j.amount)}</Text>
            </Card>
          </Pressable>
        );
      }}
    />
  );
}
