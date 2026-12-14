import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, FlatList, RefreshControl, Switch, Text, View } from "react-native";
import { Button, Card, Empty, ErrorBox } from "../../components/ui";
import { Job } from "../../lib/api";
import { dayLabel, euro, hhmm } from "../../lib/format";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export default function Disponibles() {
  const { api } = useSession();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [online, setOnline] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    try {
      const [ov, list] = await Promise.all([api.overview(), api.openJobs()]);
      setOnline(ov.online); setJobs(list); setError(null);
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [api]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const toggle = async (v: boolean) => {
    if (!api) return;
    setOnline(v);
    try { await api.setOnline(v); await load(); } catch (e) { setOnline(!v); setError((e as Error).message); }
  };
  const accept = async (j: Job) => {
    if (!api) return;
    setBusy(j.id); setError(null);
    try { await api.accept(j.id); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); Alert.alert("Ménage accepté", `${dayLabel(j.date)} à ${j.city ?? ""}. Retrouvez-le dans Mes ménages.`); await load(); }
    catch (e) { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); setError((e as Error).message); }
    finally { setBusy(null); }
  };

  return (
    <FlatList
      data={jobs}
      keyExtractor={(j) => j.id}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { setLoading(true); void load(); }} />}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Card style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "800", color: colors.navy, fontSize: 16 }}>{online ? "Vous êtes en ligne" : "Vous êtes hors ligne"}</Text>
              <Text style={{ color: colors.mute }}>{online ? "Les ménages autour de vous s'affichent." : "Passez en ligne pour voir les ménages."}</Text>
            </View>
            <Switch value={!!online} onValueChange={(v) => void toggle(v)} trackColor={{ true: colors.blue }} />
          </Card>
          <ErrorBox text={error} />
        </View>
      }
      ListEmptyComponent={!loading ? <Empty title={online ? "Aucun ménage pour l'instant" : "Hors ligne"} hint={online ? "Tirez vers le bas pour actualiser." : undefined} /> : undefined}
      renderItem={({ item: j }) => (
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontWeight: "800", color: colors.navy, fontSize: 17 }}>{dayLabel(j.date)}</Text>
            <Text style={{ fontWeight: "900", color: colors.ok, fontSize: 17 }}>{euro(j.amount)}</Text>
          </View>
          <Text style={{ color: colors.text }}>{j.title}</Text>
          <Text style={{ color: colors.mute }}>{hhmm(j.window_start)} – {hhmm(j.window_end)} · {j.city ?? ""}{j.distance_km != null ? ` · ${Math.round(j.distance_km)} km` : ""}</Text>
          <Button label="Accepter ce ménage" onPress={() => void accept(j)} busy={busy === j.id} />
        </Card>
      )}
    />
  );
}
