import { Text } from "react-native";
import { Card, Empty } from "../../components/ui";
import { Loader } from "../../components/list";
import { addDays, interventions, today } from "../../lib/data";
import { colors } from "../../lib/theme";

const label = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export default function Planning() {
  return (
    <Loader load={() => interventions(today(), addDays(today(), 7))}>
      {(list) => {
        const days = [...new Set(list.map((i) => i.scheduled_date))];
        if (!days.length) return <Empty title="Rien de planifié cette semaine" />;
        return <>{days.map((d) => (
          <Card key={d}>
            <Text style={{ fontWeight: "900", color: colors.navy, textTransform: "capitalize" }}>{label(d)}</Text>
            {list.filter((i) => i.scheduled_date === d).map((i) => (
              <Text key={i.id} style={{ color: colors.text }}>{i.start_time?.slice(0, 5) ?? "—"} · {i.clients?.name ?? i.title}{i.assignee ? ` (${i.assignee})` : ""}</Text>
            ))}
          </Card>
        ))}</>;
      }}
    </Loader>
  );
}
