/* eslint-disable react/no-unescaped-entities */
import React from "react";
import { Page, Text, View } from "@react-pdf/renderer";
import { Bar, Body, C, Company, Footer, Letterhead, Meta, PageShell, Party, Totals, money, s } from "./kit";
import { dateLong } from "./invoice";

export type PayoutInvoice = {
  invoice_no: string; date: string; amount: number; status: string; paid_on: string | null;
  cleaner: { name: string; siret: string | null; statut: string; email: string | null; city: string | null };
  lines: { date: string; city: string | null; cleaning: number; linen: number }[];
};

const cols = { date: "22%", desc: "40%", cleaning: "19%", linen: "19%" };

/**
 * Facture d'un nettoyeur indépendant à ProClean Empire, établie par ProClean Empire en son nom et pour son compte (autofacturation).
 * Le nettoyeur n'a rien à émettre : ses ménages validés sont enregistrés dans le CRM, c'est la source de cette facture.
 */
export function PayoutInvoiceDoc({ inv, co }: { inv: PayoutInvoice; co: Company }) {
  const c = inv.cleaner;
  const tva = c.statut === "entreprise" ? "TVA selon le régime du prestataire." : "TVA non applicable, art. 293 B du CGI.";
  const label = `Autofacture ${inv.invoice_no}`;
  return (
    <PageShell co={co} title={label}>
      <Page size="A4" style={s.page}>
        <Bar />
        <Footer co={co} doc={label} />
        <Body>
          <Letterhead co={co} title="AUTOFACTURE" number={inv.invoice_no} pill={inv.status === "paye" ? "Acquittée" : "À régler"} pillTone={inv.status === "paye" ? "green" : "amber"} />
          <Meta items={[["Date d'émission", dateLong(inv.date)], ["Mode de règlement", "Virement bancaire"], ["Prestations", `${inv.lines.length} ménage${inv.lines.length > 1 ? "s" : ""}`]]} />
          <View style={[s.row, { marginBottom: 12 }]}>
            <Party title="Prestataire (émetteur)" lines={[{ t: c.name, b: true }, ...[c.siret ? `SIRET ${c.siret}` : "", c.city ?? "", c.email ?? ""].filter(Boolean).map((t) => ({ t }))]} />
            <View style={{ width: 12 }} />
            <Party tint title="Client" lines={[{ t: co.name, b: true }, ...[co.address, co.siret ? `SIRET ${co.siret}` : ""].filter(Boolean).map((t) => ({ t }))]} />
          </View>

          <View style={{ flexDirection: "row", borderBottomWidth: 1.4, borderBottomColor: C.navy, paddingBottom: 7 }}>
            <Text style={[s.label, { width: cols.date, marginBottom: 0 }]}>Date</Text>
            <Text style={[s.label, { width: cols.desc, marginBottom: 0 }]}>Prestation</Text>
            <Text style={[s.label, { width: cols.cleaning, marginBottom: 0, textAlign: "right" }]}>Ménage</Text>
            <Text style={[s.label, { width: cols.linen, marginBottom: 0, textAlign: "right" }]}>Draps lavés</Text>
          </View>
          {inv.lines.map((l, i) => (
            <View key={i} wrap={false} style={{ flexDirection: "row", paddingVertical: 7, borderBottomWidth: 0.6, borderBottomColor: C.line }}>
              <Text style={{ width: cols.date }}>{dateLong(l.date)}</Text>
              <Text style={{ width: cols.desc, color: C.navy, fontWeight: 600 }}>{`Ménage${l.city ? ` — ${l.city}` : ""}`}</Text>
              <Text style={{ width: cols.cleaning, textAlign: "right" }}>{money(l.cleaning)}</Text>
              <Text style={{ width: cols.linen, textAlign: "right" }}>{Number(l.linen) ? money(l.linen) : "—"}</Text>
            </View>
          ))}

          <View wrap={false} style={{ marginTop: 12 }}>
            <View style={s.row}>
              <View style={{ flex: 1, paddingRight: 28 }}>
                <Text style={s.label}>Autofacturation</Text>
                <Text style={{ fontSize: 8.6, lineHeight: 1.5, marginBottom: 4 }}>
                  Facture établie par ProClean Empire au nom et pour le compte de {c.name}, selon la convention d'autofacturation acceptée à l'inscription sur la plateforme (art. 289, I-2 du CGI). Le prestataire a demandé ce règlement dans l'application. Toute contestation : {co.email || "contact@procleanempire.com"}.
                </Text>
                <Text style={{ fontSize: 8.6, marginBottom: 4 }}>{tva}</Text>
                <Text style={{ fontSize: 8.6 }}>{inv.status === "paye" && inv.paid_on ? `Réglée par virement le ${dateLong(inv.paid_on)}.` : "À régler par virement sur l'IBAN renseigné par le prestataire."}</Text>
              </View>
              <Totals ht={inv.amount} byRate={[]} ttc={inv.amount} />
            </View>
          </View>
        </Body>
      </Page>
    </PageShell>
  );
}
