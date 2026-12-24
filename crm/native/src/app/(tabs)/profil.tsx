import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, ScrollView, Text } from "react-native";
import { Button, Card, ErrorBox, Pill } from "../../components/ui";
import { Identity, Overview } from "../../lib/api";
import { TrainingState } from "../../lib/formation";
import { enablePush } from "../../lib/push";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export default function Profil() {
  const { api, signOut } = useSession();
  const router = useRouter();
  const [ov, setOv] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [train, setTrain] = useState<TrainingState | null>(null);
  const [ident, setIdent] = useState<Identity | null>(null);

  useFocusEffect(useCallback(() => {
    api?.overview().then(setOv).catch((e: Error) => setError(e.message));
    api?.training().then(setTrain).catch(() => undefined);
    api?.identity().then(setIdent).catch(() => undefined);
  }, [api]));
  const certified = !!train?.certified_at;
  /** Pastille « nettoyeur certifié » : seulement si la formation est réussie avec plus de 80 %. */
  const topCertified = certified && (train?.score ?? 0) > 80;
  const verified = ident?.status === "verifie" || ident?.status === "non_requis";

  const push = async () => {
    if (!api) return;
    setBusy(true); setError(null);
    try { const r = await enablePush(api); if (r.ok) Alert.alert("Notifications activées", "Vous serez prévenu dès qu'un ménage correspond à votre zone."); else setError(r.reason ?? "Impossible d'activer les notifications."); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <ErrorBox text={error} />
      {ov ? (
        <Card>
          <Text style={{ fontSize: 20, fontWeight: "900", color: colors.navy }}>{ov.name}</Text>
          {topCertified ? <Pill text="✓ Nettoyeur certifié" tone="ok" /> : null}
          <Text style={{ color: colors.mute }}>{ov.email}</Text>
          {ov.phone ? <Text style={{ color: colors.mute }}>{ov.phone}</Text> : null}
          <Text style={{ color: colors.text }}>Zone : {ov.postal_code} {ov.city}, rayon {ov.radius_km} km</Text>
          <Text style={{ color: colors.text }}>IBAN : {ov.iban_hint ?? "non renseigné"}</Text>
          <Text style={{ color: colors.text }}>{ov.done} ménage{ov.done > 1 ? "s" : ""} réalisé{ov.done > 1 ? "s" : ""}</Text>
        </Card>
      ) : null}
      <Card>
        <Text style={{ fontWeight: "800", color: colors.navy }}>Pour accepter des ménages</Text>
        <Text style={{ color: certified ? colors.ok : colors.warn }}>{certified ? `✓ Formation réussie (certificat ${train?.certificate_no})` : "Formation à terminer (3 modules)"}</Text>
        <Text style={{ color: verified ? colors.ok : colors.warn }}>{verified ? "✓ Identité vérifiée" : ident?.status === "en_cours" ? "Identité : vérification en cours" : "Identité à vérifier"}</Text>
        {!certified && <Button label="Ma formation" onPress={() => router.push("/formation")} />}
        {certified && <Button label="Revoir la formation" kind="ghost" onPress={() => router.push("/formation")} />}
        {!verified && <Button label="Vérifier mon identité" onPress={() => router.push("/identite")} />}
      </Card>
      <Button label="Activer les notifications" onPress={() => void push()} busy={busy} />
      <Button label="Me déconnecter" kind="danger" onPress={() => Alert.alert("Se déconnecter ?", "Vous pourrez vous reconnecter avec votre lien.", [{ text: "Annuler", style: "cancel" }, { text: "Me déconnecter", style: "destructive", onPress: () => { void signOut().then(() => router.replace("/connexion")); } }])} />
    </ScrollView>
  );
}
