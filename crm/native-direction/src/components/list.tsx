import { useFocusEffect } from "expo-router";
import { ReactNode, useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView } from "react-native";
import { ErrorBox } from "./ui";
import { colors } from "../lib/theme";

/** Écran qui charge au retour sur l'onglet et se rafraîchit en tirant vers le bas. */
export function Loader<T>({ load, children, header }: { load: () => Promise<T>; children: (d: T) => ReactNode; header?: ReactNode }) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const run = useCallback(async () => { try { setData(await load()); setError(null); } catch (e) { setError((e as Error).message); } }, [load]);
  useFocusEffect(useCallback(() => { void run(); }, [run]));
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 10 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void run().finally(() => setRefreshing(false)); }} />}>
      {header}
      <ErrorBox text={error} />
      {data === null && !error ? <ActivityIndicator style={{ marginTop: 30 }} color={colors.blue} /> : null}
      {data !== null ? children(data) : null}
    </ScrollView>
  );
}
