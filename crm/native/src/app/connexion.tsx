import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, SafeAreaView, Text, TextInput, View } from "react-native";
import { Button, ErrorBox } from "../components/ui";
import { useSession } from "../lib/session";
import { colors } from "../lib/theme";

export default function Connexion() {
  const { signIn } = useSession();
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const go = async (input: string) => {
    setBusy(true); setError(null);
    const ok = await signIn(input);
    setBusy(false);
    if (ok) router.replace("/(tabs)/missions");
    else setError("Lien non reconnu. Collez le lien reçu par e-mail (il se termine par une longue suite de lettres et de chiffres).");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, padding: 24, justifyContent: "center", gap: 16 }}>
        <Text style={{ fontSize: 32, fontWeight: "900", color: colors.navy }}>ProClean Nettoyeur</Text>
        <Text style={{ fontSize: 16, color: colors.mute }}>Collez votre lien personnel reçu par e-mail pour retrouver vos ménages.</Text>
        <TextInput
          value={value} onChangeText={setValue} placeholder="https://…/nettoyeur/…" autoCapitalize="none" autoCorrect={false} multiline
          style={{ backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 14, minHeight: 90, fontSize: 15, color: colors.text }}
        />
        <ErrorBox text={error} />
        <Button label="Me connecter" onPress={() => void go(value)} busy={busy} disabled={value.trim().length < 20} />
        <Button label="Coller depuis le presse-papiers" kind="ghost" onPress={async () => { const t = await Clipboard.getStringAsync(); setValue(t); if (t) void go(t); }} />
        <View style={{ height: 8 }} />
        <Text style={{ color: colors.mute, textAlign: "center" }}>Pas de lien ? Inscrivez-vous sur le site, vous le recevrez par e-mail.</Text>
        <Button label="Créer mon compte" kind="ghost" onPress={() => void Linking.openURL("https://proclean-crm.vercel.app/nettoyeur/inscription")} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
