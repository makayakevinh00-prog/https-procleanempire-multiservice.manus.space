/* eslint-disable jsx-a11y/alt-text */
import React from "react";
import { Image, Page, Text, View } from "@react-pdf/renderer";
import {
  Bar,
  Body,
  C,
  Company,
  Footer,
  Letterhead,
  Meta,
  PageShell,
  Party,
  s,
} from "./kit";

export interface ReportPhoto {
  src: string;
  caption: string | null;
}
export interface ReportData {
  ref: string; // référence courte affichée sous le titre (date de l'intervention)
  title: string;
  dateLabel: string;
  place: string;
  clientName: string;
  clientLines: string[];
  /** Travaux réalisés, regroupés par zone (points de contrôle cochés). */
  zones: { name: string; items: string[] }[];
  /** Photos regroupées : « Après l'intervention », « Avant l'intervention ». */
  groups: { title: string; photos: ReportPhoto[] }[];
  note?: string | null;
}

const W = 121,
  H = 161,
  G = 9,
  PER_ROW = 4;
const rows = <T,>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / PER_ROW) }, (_, i) =>
    list.slice(i * PER_ROW, i * PER_ROW + PER_ROW),
  );

/** Compte rendu d'intervention remis au client : travaux réalisés et photos. Aucun montant n'y figure. */
export function ReportDoc({ d, co }: { d: ReportData; co: Company }) {
  const label = `Compte rendu — ${d.ref}`;
  return (
    <PageShell co={co} title={label}>
      <Page size="A4" style={s.page}>
        <Bar />
        <Footer co={co} doc={label} />
        <Body>
          <Letterhead
            co={co}
            title="COMPTE RENDU"
            number={d.ref}
            pill="Intervention réalisée"
            pillTone="green"
          />
          <Meta
            items={[
              ["Date d'intervention", d.dateLabel],
              ["Lieu", d.place || "—"],
              ["Prestation", d.title],
            ]}
          />
          <View style={[s.row, { marginBottom: 14 }]}>
            <Party
              tint
              title="Client"
              lines={[
                { t: d.clientName, b: true },
                ...d.clientLines.map((t) => ({ t })),
              ]}
            />
            <View style={{ width: 12 }} />
            <Party
              title="Réalisé par"
              lines={[
                { t: co.name, b: true },
                { t: co.address },
                { t: [co.phone, co.email].filter(Boolean).join(" · ") },
              ]}
            />
          </View>
          <Text style={[s.h2, { fontSize: 15, marginBottom: 6 }]}>
            Compte rendu de l&apos;intervention
          </Text>
          <Text style={{ fontSize: 10, lineHeight: 1.6 }}>
            L&apos;intervention a été réalisée le {d.dateLabel.toLowerCase()}.
            Vous trouverez ci-dessous{" "}
            {d.zones.length ? "le détail des travaux réalisés et " : ""}les
            photos prises sur place.
          </Text>
          {d.note ? (
            <Text style={{ fontSize: 10, lineHeight: 1.6, marginTop: 6 }}>
              {d.note}
            </Text>
          ) : null}

          {d.zones.length ? (
            <View style={{ marginTop: 14 }}>
              <View
                style={{
                  borderBottomWidth: 1.4,
                  borderBottomColor: C.navy,
                  paddingBottom: 5,
                  marginBottom: 7,
                }}
              >
                <Text style={[s.h2, { fontSize: 12 }]}>Travaux réalisés</Text>
              </View>
              {d.zones.map((z) => (
                <View key={z.name} wrap={false} style={{ marginBottom: 6 }}>
                  {z.name ? (
                    <Text
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        color: C.navy,
                        marginBottom: 2,
                      }}
                    >
                      {z.name}
                    </Text>
                  ) : null}
                  {z.items.map((it, i) => (
                    <Text
                      key={i}
                      style={{ fontSize: 9.3, lineHeight: 1.6 }}
                    >{`•  ${it}`}</Text>
                  ))}
                </View>
              ))}
            </View>
          ) : null}

          {d.groups
            .filter((g) => g.photos.length)
            .map((g) => (
              <View key={g.title} style={{ marginTop: 14 }}>
                <View
                  wrap={false}
                  style={{
                    borderBottomWidth: 1.4,
                    borderBottomColor: C.navy,
                    paddingBottom: 5,
                  }}
                >
                  <Text
                    style={[s.h2, { fontSize: 12 }]}
                  >{`${g.title} (${g.photos.length})`}</Text>
                </View>
                {rows(g.photos).map((r, ri) => (
                  <View
                    key={ri}
                    wrap={false}
                    style={{ flexDirection: "row", marginTop: 9 }}
                  >
                    {r.map((p, i) => (
                      <View
                        key={i}
                        style={{
                          width: W,
                          marginRight: i === PER_ROW - 1 ? 0 : G,
                        }}
                      >
                        <Image
                          src={p.src}
                          style={{
                            width: W,
                            height: H,
                            borderRadius: 5,
                            objectFit: "cover",
                          }}
                        />
                        {p.caption ? (
                          <Text
                            style={{
                              fontSize: 7.5,
                              color: C.grey,
                              marginTop: 4,
                            }}
                          >
                            {p.caption}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            ))}

          <View
            wrap={false}
            style={{
              marginTop: 16,
              padding: 12,
              backgroundColor: C.light,
              borderRadius: 6,
            }}
          >
            <Text style={s.label}>Pour toute question</Text>
            <Text style={{ fontSize: 9.3, lineHeight: 1.6 }}>
              Nous restons à votre disposition pour tout complément :{" "}
              {[co.email, co.phone].filter(Boolean).join(" — ")}.
            </Text>
          </View>
        </Body>
      </Page>
    </PageShell>
  );
}
