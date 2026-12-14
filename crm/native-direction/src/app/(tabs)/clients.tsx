import { useState } from "react";
import { Linking, Text, TextInput, View } from "react-native";
import { Button, Card, Empty } from "../../components/ui";
import { Loader } from "../../components/list";
import { clients } from "../../lib/data";
import { colors } from "../../lib/theme";

export default function Clients() {
  const [q, setQ] = useState("");
  return (
    <View style={{ flex: 1 }}>
    <TextInput value={q} onChangeText={setQ} placeholder="Rechercher un client" autoCorrect={false} style={{ margin: 16, marginBottom: 0, height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: "#fff", paddingHorizontal: 14, fontSize: 16, color: colors.text }} />
    <Loader key={q} load={() => clients(q)}>
      {(list) => list.length === 0 ? <Empty title="Aucun client trouvé" /> : <>{list.map((c) => (
        <Card key={c.id}>
          <Text style={{ fontWeight: "800", color: colors.navy }}>{c.name}</Text>
          <Text style={{ color: colors.mute }}>{[c.contact_name, c.city].filter(Boolean).join(" · ") || c.kind || ""}</Text>
          {c.phone ? <Button label={`Appeler ${c.phone}`} kind="ghost" onPress={() => void Linking.openURL(`tel:${c.phone}`)} /> : null}
          {c.email ? <Button label="Écrire un e-mail" kind="ghost" onPress={() => void Linking.openURL(`mailto:${c.email}`)} /> : null}
        </Card>
      ))}</>}
    </Loader>
    </View>
  );
}
