import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { Button, Card, ErrorBox } from "../../components/ui";
import { FormationModule, MODULES, TrainingQuestion, TrainingResult } from "../../lib/formation";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export default function Examen() {
  const { m } = useLocalSearchParams<{ m: FormationModule }>();
  const { api } = useSession();
  const router = useRouter();
  const [qs, setQs] = useState<TrainingQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<TrainingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (api && m) api.trainingQuestions(m).then(setQs).catch((e: Error) => setError(e.message)); }, [api, m]);

  const submit = async () => {
    if (!api || !m) return;
    setBusy(true); setError(null);
    try { const r = await api.trainingSubmit(m, answers); setResult(r); void Haptics.notificationAsync(r.passed ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  if (!qs) return error ? <ScrollView contentContainerStyle={{ padding: 16 }}><ErrorBox text={error} /></ScrollView> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.blue} />;

  if (result) {
    const why = new Map(result.wrong.map((w) => [w.id, w.why]));
    return (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Card style={{ backgroundColor: result.passed ? colors.okBg : colors.warnBg }}>
          <Text style={{ fontSize: 26, fontWeight: "900", color: result.passed ? colors.ok : colors.warn }}>{result.score} %</Text>
          <Text style={{ fontWeight: "800", color: result.passed ? colors.ok : colors.warn }}>{result.passed ? "Module réussi" : `Pas encore : ${result.pass_mark} % demandés`}</Text>
          <Text style={{ color: colors.text }}>{result.good} bonne{result.good > 1 ? "s" : ""} réponse{result.good > 1 ? "s" : ""} sur {result.total}.{result.certified ? " Vous êtes certifié(e) ProClean : vous pouvez accepter des ménages." : ""}</Text>
        </Card>
        {result.wrong.length > 0 && <Text style={{ fontWeight: "800", color: colors.navy, fontSize: 16 }}>À revoir</Text>}
        {qs.filter((q) => why.has(q.id)).map((q) => (
          <Card key={q.id}><Text style={{ fontWeight: "700", color: colors.navy }}>{q.question}</Text><Text style={{ color: colors.text }}>{why.get(q.id)}</Text></Card>
        ))}
        <Button label="Retour à la formation" onPress={() => router.back()} />
        {!result.passed && <Button label="Revoir le cours" kind="ghost" onPress={() => router.replace({ pathname: "/formation/cours", params: { m } })} />}
      </ScrollView>
    );
  }

  const done = Object.keys(answers).length;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 20, fontWeight: "900", color: colors.navy }}>{MODULES[m as FormationModule]?.title}</Text>
      <ErrorBox text={error} />
      {qs.map((q, qi) => (
        <Card key={q.id}>
          <Text style={{ fontWeight: "800", color: colors.navy }}>{qi + 1}. {q.question}</Text>
          {q.options.map((o, oi) => {
            const on = answers[q.id] === oi;
            return (
              <Pressable key={oi} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => { void Haptics.selectionAsync(); setAnswers((a) => ({ ...a, [q.id]: oi })); }}
                style={{ padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: on ? colors.blue : colors.line, backgroundColor: on ? colors.bg : colors.card }}>
                <Text style={{ color: colors.text }}>{o}</Text>
              </Pressable>
            );
          })}
        </Card>
      ))}
      <View><Text style={{ color: colors.mute, marginBottom: 8 }}>{done} / {qs.length} réponses</Text>
        <Button label="Envoyer mes réponses" onPress={() => void submit()} busy={busy} disabled={done < qs.length} /></View>
    </ScrollView>
  );
}
