import * as Haptics from "expo-haptics";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, ScrollView, Text, TextInput } from "react-native";
import { Button, Card, ErrorBox, Pill } from "../../components/ui";
import { MyJob } from "../../lib/api";
import { dayLabel, euro, hhmm, isToday } from "../../lib/format";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export default function Mission() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const router = useRouter();
  const [job, setJob] = useState<MyJob | null>(null);
  const [needPhotos, setNeedPhotos] = useState(true);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    try { const r = await api.myJobs(); setNeedPhotos(r.require_photos); setJob(r.jobs.find((j) => j.id === id) ?? null); setError(null); } catch (e) { setError((e as Error).message); }
  }, [api, id]);
  useEffect(() => { void load(); }, [load]);

  const run = async (key: string, fn: () => Promise<unknown>, done?: string) => {
    setBusy(key); setError(null);
    try { await fn(); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); if (done) Alert.alert(done); await load(); }
    catch (e) { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); setError((e as Error).message); }
    finally { setBusy(null); }
  };

  /** Prend une photo, la réduit à moins de 1,5 Mo (limite de l'envoi) puis l'envoie. */
  const photo = async (kind: "avant" | "apres") => {
    if (!api || !job) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert("Caméra refusée", "Autorisez la caméra dans Réglages, ProClean Nettoyeur."); return; }
    const shot = await ImagePicker.launchCameraAsync({ quality: 1 });
    if (shot.canceled || !shot.assets?.[0]) return;
    await run(`photo-${kind}`, async () => {
      const small = await ImageManipulator.manipulateAsync(shot.assets[0].uri, [{ resize: { width: 1280 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (!small.base64) throw new Error("Photo illisible, réessayez.");
      await api.addPhoto(job.id, kind, small.base64);
    });
  };

  if (!job) return <ScrollView contentContainerStyle={{ padding: 16 }}><ErrorBox text={error ?? "Ménage introuvable."} /></ScrollView>;
  const open = ["acceptee", "a_reprendre"].includes(job.status);
  const today = isToday(job.date);
  const canFinish = open && job.arrived_at && (!needPhotos || (job.photos_before > 0 && job.photos_after > 0));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <ErrorBox text={error} />
      <Card>
        <Text style={{ fontSize: 22, fontWeight: "900", color: colors.navy }}>{dayLabel(job.date)}</Text>
        <Text style={{ color: colors.text, fontSize: 16 }}>{job.title}</Text>
        <Text style={{ color: colors.mute }}>{hhmm(job.window_start)} – {hhmm(job.window_end)}</Text>
        <Text style={{ color: colors.ok, fontWeight: "900", fontSize: 18 }}>{euro(job.amount)}</Text>
        {job.review_note ? <Pill text={job.review_note} tone="warn" /> : null}
      </Card>
      <Card>
        <Text style={{ fontWeight: "800", color: colors.navy }}>Adresse</Text>
        <Text style={{ color: colors.text }}>{job.address ?? `${job.postal_code ?? ""} ${job.city ?? ""}`}</Text>
        {job.access_notes ? <Text style={{ color: colors.mute }}>Accès : {job.access_notes}</Text> : null}
        <Button kind="ghost" label="Ouvrir dans Plans" onPress={() => void Linking.openURL(`http://maps.apple.com/?q=${encodeURIComponent(`${job.address ?? ""} ${job.postal_code ?? ""} ${job.city ?? ""}`)}`)} />
      </Card>
      {open ? (
        <Card>
          <Text style={{ fontWeight: "800", color: colors.navy }}>Étapes</Text>
          {!job.arrived_at ? (
            <Button label={today ? "Je suis sur place" : "Disponible le jour du ménage"} disabled={!today} busy={busy === "arrive"} onPress={() => void run("arrive", () => api!.arrive(job.id))} />
          ) : (
            <Pill text="Arrivée pointée" tone="ok" />
          )}
          <Button label={`Photo avant (${job.photos_before})`} kind="ghost" disabled={!job.arrived_at} busy={busy === "photo-avant"} onPress={() => void photo("avant")} />
          <Button label={`Photo après (${job.photos_after})`} kind="ghost" disabled={!job.arrived_at} busy={busy === "photo-apres"} onPress={() => void photo("apres")} />
          <TextInput value={note} onChangeText={setNote} placeholder="Une remarque pour l'équipe (facultatif)" multiline style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, minHeight: 70, backgroundColor: "#fff" }} />
          <Button label="Terminer le ménage" disabled={!canFinish} busy={busy === "finish"} onPress={() => void run("finish", () => api!.finish(job.id, note), "Ménage envoyé pour vérification.").then(() => router.back())} />
          {needPhotos && !canFinish ? <Text style={{ color: colors.mute }}>Pointez votre arrivée et ajoutez au moins une photo avant et une photo après.</Text> : null}
        </Card>
      ) : null}
    </ScrollView>
  );
}
