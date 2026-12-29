import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fetchTreasury, type Treasury } from "@/lib/qonto";
import { monthLabel, monthOf, parisToday } from "@/lib/domain/dates";
import { num } from "@/lib/data";
import { tvaRestante } from "@/lib/indicateurs";
import { PageHeader, Empty } from "@/components/crm/page-header";
import { Card } from "@/components/ui/card";
import { Stat } from "@/components/ui/stat";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { formatEUR } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Trésorerie : ce que dit la banque (Qonto, lecture seule) à côté de ce que dit le CRM. Réservée au patron. */
export default async function TreasuryPage() {
  const sb = createClient();
  const month = monthOf(parisToday()), since = `${month}-01`;
  let bank: Treasury | null = null, problem = "";
  try { bank = await fetchTreasury(`${since}T00:00:00Z`); } catch (e) { problem = (e as Error).message; }

  const [inv, pay, sup] = await Promise.all([
    sb.from("invoices").select("total_ht, total_ttc, paid_amount, status").in("status", ["envoye", "en_retard"]),
    sb.from("payments").select("amount").gt("amount", 0).gte("received_at", since),
    sb.from("supplier_payments").select("amount").gte("paid_on", since)
  ]);
  for (const r of [inv, pay, sup]) if (r.error) throw new Error(r.error.message);
  const sum = (rows: unknown[] | null, f: (r: any) => number) => Math.round((rows ?? []).reduce<number>((a, r) => a + f(r), 0) * 100) / 100;
  const due = sum(inv.data, (i) => num(i.total_ttc) - num(i.paid_amount));
  const late = sum((inv.data ?? []).filter((i: any) => i.status === "en_retard"), (i) => num(i.total_ttc) - num(i.paid_amount));
  const tva = tvaRestante((inv.data ?? []) as any[]);
  const crmIn = sum(pay.data, (p) => num(p.amount)), crmOut = sum(sup.data, (p) => num(p.amount));

  return (
    <>
      <PageHeader title="Trésorerie" subtitle={`La banque et le CRM côte à côte, ${monthLabel(month)}. Lecture seule : aucun virement ne part d'ici.`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Solde en banque" value={bank ? formatEUR(bank.total) : "—"} />
        <Stat label="Factures à encaisser (TTC)" value={formatEUR(due)} sub={late ? `dont ${formatEUR(late)} en retard` : undefined} href="/factures" tone={late ? "orange" : "blue"} />
        <Stat label="Solde après encaissement" value={bank ? formatEUR(bank.total + due) : "—"} sub={`si tout est payé, avant dépenses${tva > 0 ? ` ; dont ${formatEUR(tva)} de TVA à reverser` : ""}`} />
      </div>
      {!bank ? (
        <Card><Empty>La banque ne répond pas : {problem}</Empty></Card>
      ) : (
        <>
          <Card className="mb-4">
            <Table>
              <thead><tr><Th>Ce mois-ci</Th><Th className="text-right">Banque</Th><Th className="text-right">CRM</Th><Th className="text-right">Écart</Th></tr></thead>
              <tbody>
                {([["Argent reçu", bank.received, crmIn, "/paiements"], ["Argent sorti", bank.spent, crmOut, "/fournisseurs"]] as const).map(([label, b, c, href]) => (
                  <Tr key={label}>
                    <Td><Link href={href} className="font-medium hover:underline">{label}</Link></Td>
                    <Td className="num text-right">{formatEUR(b)}</Td>
                    <Td className="num text-right">{formatEUR(c)}</Td>
                    <Td className="num text-right font-semibold">{formatEUR(Math.round((b - c) * 100) / 100)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <p className="border-t px-5 py-3 text-xs text-muted-foreground">Un écart sur l&apos;argent sorti veut dire que des dépenses ne sont pas saisies dans Fournisseurs.</p>
          </Card>
          <Card>
            <ul className="divide-y text-sm">
              {bank.accounts.map((a) => (
                <li key={a.name + a.ibanEnd} className="flex justify-between gap-3 px-5 py-3"><span>{a.name}{a.ibanEnd && <span className="text-muted-foreground"> · …{a.ibanEnd}</span>}</span><b className="num">{formatEUR(a.balance)}</b></li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </>
  );
}
