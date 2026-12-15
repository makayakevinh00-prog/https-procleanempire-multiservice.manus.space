import React from "react";
import { Page, Text, View } from "@react-pdf/renderer";
import {
  Bar,
  Body,
  C,
  Company,
  Footer,
  Letterhead,
  Meta,
  PageShell,
  dateFr,
  s,
} from "./kit";
import type { Bloc, Processus } from "../processus";

/** Référence courte d'un process, affichée sous le titre. */
export const refOf = (p: Processus, index: number) =>
  `PR-${String(index + 1).padStart(2, "0")}`;

function BlocPdf({ b }: { b: Bloc }) {
  if (b.type === "texte")
    return (
      <Text style={{ fontSize: 10, lineHeight: 1.5, marginBottom: 7 }}>
        {b.texte}
      </Text>
    );
  if (b.type === "alerte") {
    return (
      <View
        wrap={false}
        style={{
          flexDirection: "row",
          backgroundColor: C.amberSoft,
          borderRadius: 6,
          marginBottom: 8,
        }}
      >
        <View
          style={{
            width: 4,
            backgroundColor: C.amber,
            borderTopLeftRadius: 6,
            borderBottomLeftRadius: 6,
          }}
        />
        <View style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 11 }}>
          <Text
            style={{
              fontSize: 7.5,
              fontWeight: 700,
              letterSpacing: 1.1,
              color: C.amber,
              textTransform: "uppercase",
              marginBottom: 3,
            }}
          >
            À retenir
          </Text>
          <Text style={{ fontSize: 9.5, lineHeight: 1.45, color: C.ink }}>
            {b.texte}
          </Text>
        </View>
      </View>
    );
  }
  if (b.type === "liste") {
    return (
      <View style={{ marginBottom: 7 }}>
        {b.titre ? (
          <Text style={[s.label, { marginTop: 2 }]}>{b.titre}</Text>
        ) : null}
        {b.items.map((it, i) => (
          <View
            key={i}
            wrap={false}
            style={{ flexDirection: "row", marginBottom: 4 }}
          >
            <View
              style={{
                width: 5,
                height: 5,
                borderRadius: 3,
                backgroundColor: C.blue,
                marginTop: 4.5,
                marginRight: 8,
              }}
            />
            <Text style={{ flex: 1, fontSize: 10, lineHeight: 1.45 }}>
              {it}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  const first = b.colonnes.length > 2 ? 1.1 : 1;
  return (
    <View style={{ marginBottom: 9 }}>
      {b.titre ? (
        <Text style={[s.label, { marginTop: 2 }]}>{b.titre}</Text>
      ) : null}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: C.navy,
          borderTopLeftRadius: 5,
          borderTopRightRadius: 5,
          paddingVertical: 6,
          paddingHorizontal: 9,
        }}
      >
        {b.colonnes.map((c, i) => (
          <Text
            key={i}
            style={{
              flex: i === 0 ? first : 1.5,
              fontSize: 7.5,
              fontWeight: 700,
              letterSpacing: 0.9,
              color: C.white,
              textTransform: "uppercase",
              paddingRight: 8,
            }}
          >
            {c}
          </Text>
        ))}
      </View>
      {b.lignes.map((l, r) => (
        <View
          key={r}
          wrap={false}
          style={{
            flexDirection: "row",
            paddingVertical: 6,
            paddingHorizontal: 9,
            backgroundColor: r % 2 ? C.light : C.white,
            borderBottomWidth: 0.6,
            borderBottomColor: C.line,
          }}
        >
          {l.map((c, i) => (
            <Text
              key={i}
              style={{
                flex: i === 0 ? first : 1.5,
                fontSize: 9,
                lineHeight: 1.4,
                paddingRight: 8,
                fontWeight: i === 0 ? 700 : 400,
                color: i === 0 ? C.navy : C.ink,
              }}
            >
              {c}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Process interne ProClean Empire, mis en page comme les autres documents de la maison. */
export function ProcessusDoc({
  p,
  co,
  reference,
}: {
  p: Processus;
  co: Company;
  reference: string;
}) {
  const label = `${p.titre} — ${reference}`;
  return (
    <PageShell co={co} title={label}>
      <Page size="A4" style={s.page}>
        <Bar />
        <Footer co={co} doc={label} />
        <Body>
          <Letterhead
            co={co}
            title="PROCESSUS"
            number={reference}
            pill="Document interne"
          />
          <View
            style={{
              backgroundColor: C.blueSoft,
              borderRadius: 8,
              paddingVertical: 14,
              paddingHorizontal: 16,
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                fontFamily: "Jakarta",
                fontWeight: 800,
                fontSize: 19,
                color: C.navy,
                lineHeight: 1.2,
                marginBottom: 5,
              }}
            >
              {p.titre}
            </Text>
            <Text style={{ fontSize: 10.5, lineHeight: 1.45, color: C.ink }}>
              {p.resume}
            </Text>
          </View>
          <Meta
            items={[
              ["Mis à jour le", p.miseAJour ? dateFr(p.miseAJour) : "—"],
              ["Révision", "Tous les 15 jours"],
              ["Diffusion", "Interne, ne pas transmettre à un client"],
            ]}
          />
          {p.sections.map((sec) => (
            <View key={sec.titre} style={{ marginTop: 8 }}>
              <View
                wrap={false}
                minPresenceAhead={60}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 7,
                  paddingBottom: 5,
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                }}
              >
                <View
                  style={{
                    width: 3,
                    height: 14,
                    backgroundColor: C.blue,
                    borderRadius: 2,
                    marginRight: 8,
                  }}
                />
                <Text style={s.h2}>{sec.titre}</Text>
              </View>
              {sec.blocs.map((b, i) => (
                <BlocPdf key={i} b={b} />
              ))}
            </View>
          ))}
        </Body>
      </Page>
    </PageShell>
  );
}
