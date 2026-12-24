import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, RefreshControl, Text, View } from "react-native";
import { Button, Card, Empty, ErrorBox } from "../../components/ui";
import { Job } from "../../lib/api";
import { dayLabel, euro, hhmm } from "../../lib/format";
import { useOnline } from "../../lib/online";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export default function Disponibles() {
  const { api } = useSession();
  const [jobs, setJobs] = useState<Job[]>([]);
  const { online, version } = useOnline();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    try {
      setJobs(await api.openJobs()); setError(null);
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [api]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { void load(); }, [version, load]);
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
          <Card>
            <Text style={{ fontWeight: "800", color: colors.navy, fontSize: 16 }}>{online ? "Vous êtes en ligne" : "Vous êtes hors ligne"}</Text>
            <Text style={{ color: colors.mute }}>{online ? "Les ménages autour de vous s'affichent." : "Passez en ligne (bouton en haut à droite) pour voir les ménages."}</Text>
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
