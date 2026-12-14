import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { Button, Card } from "../../components/ui";
import { FormationModule, MODULES } from "../../lib/formation";
import { colors } from "../../lib/theme";

export default function Cours() {
  const { m } = useLocalSearchParams<{ m: FormationModule }>();
  const router = useRouter();
  const mod = MODULES[m as FormationModule];
  if (!mod) return null;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: "900", color: colors.navy }}>{mod.title}</Text>
      <Text style={{ color: colors.mute }}>{mod.lead}</Text>
      {mod.revision.map((r) => (
        <Card key={r.title}>
          <Text style={{ fontWeight: "800", fontSize: 16, color: colors.navy }}>{r.title}</Text>
          {r.points.map((p) => (
            <View key={p} style={{ flexDirection: "row", gap: 8 }}><Text style={{ color: colors.blue, fontWeight: "900" }}>•</Text><Text style={{ flex: 1, color: colors.text, lineHeight: 21 }}>{p}</Text></View>
          ))}
        </Card>
      ))}
      <Button label="Passer l'examen" onPress={() => router.replace({ pathname: "/formation/examen", params: { m } })} />
    </ScrollView>
  );
}
