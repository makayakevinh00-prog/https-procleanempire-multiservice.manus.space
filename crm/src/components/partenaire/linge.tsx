import { Shirt, MapPin, Send } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { dayFr } from "@/lib/cleaner-ui";
import type { Laundromat } from "@/lib/laveries";
import { partnerLaundryDeleteAction, partnerLaundrySaveAction, partnerLaundrySendAction, partnerListingLaundryAction } from "@/app/actions/nettoyeur";

export type Laundry = { partners: { id: string; name: string; kind: string; address: string | null; postal_code: string | null; city: string | null; phone: string | null; email: string | null; hours: string | null; notes: string | null; turnaround_days: number }[]; listings: { id: string; name: string; laundry_id: string | null; address: string | null; postal_code: string | null; city: string | null }[] };
export type LaundryStep = { listing: string; listing_id: string; out: string; next_in: string | null; per_stay: number | null; partner_id: string | null; partner: string | null; turnaround: number | null; back_by: string | null; drop_by: string | null; late: boolean; too_short: boolean };
const inp = "h-10 w-full rounded-lg border border-border bg-white px-3 text-[14px]";
const KIND: Record<string, string> = { blanchisserie: "Blanchisserie", pressing: "Pressing", laverie: "Laverie", autre: "Autre" };

function PartnerForm({ token, p }: { token: string; p?: Laundry["partners"][number] }) {
  return (
    <form action={partnerLaundrySaveAction.bind(null, token, p?.id ?? null)} className="grid gap-3 sm:grid-cols-2">
      <label className="block"><span className="mb-1 block text-[13px] font-medium">Nom *</span><input name="name" required minLength={2} defaultValue={p?.name ?? ""} className={inp} placeholder="Blanchisserie du Centre" /></label>
      <label className="block"><span className="mb-1 block text-[13px] font-medium">Type</span><select name="kind" defaultValue={p?.kind ?? "blanchisserie"} className={inp}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="block sm:col-span-2"><span className="mb-1 block text-[13px] font-medium">Adresse</span><input name="address" defaultValue={p?.address ?? ""} className={inp} /></label>
      <label className="block"><span className="mb-1 block text-[13px] font-medium">Code postal</span><input name="postal_code" inputMode="numeric" maxLength={5} defaultValue={p?.postal_code ?? ""} className={inp} /></label>
      <label className="block"><span className="mb-1 block text-[13px] font-medium">Ville</span><input name="city" defaultValue={p?.city ?? ""} className={inp} /></label>
      <label className="block"><span className="mb-1 block text-[13px] font-medium">Téléphone</span><input name="phone" inputMode="tel" defaultValue={p?.phone ?? ""} className={inp} /></label>
      <label className="block"><span className="mb-1 block text-[13px] font-medium">E-mail (pour lui envoyer le planning)</span><input name="email" type="email" defaultValue={p?.email ?? ""} className={inp} /></label>
      <label className="block"><span className="mb-1 block text-[13px] font-medium">Horaires</span><input name="hours" defaultValue={p?.hours ?? ""} className={inp} placeholder="Lun-sam 8h-19h" /></label>
      <label className="block"><span className="mb-1 block text-[13px] font-medium">Délai de lavage (jours)</span><input name="turnaround_days" type="number" min={0} max={14} defaultValue={p?.turnaround_days ?? 2} className={inp} /></label>
      <label className="block sm:col-span-2"><span className="mb-1 block text-[13px] font-medium">Notes (accès, tarif, consignes)</span><input name="notes" defaultValue={p?.notes ?? ""} className={inp} /></label>
      <button className="h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground sm:col-span-2">{p ? "Enregistrer" : "Ajouter ce partenaire"}</button>
    </form>
  );
}

/** Partenaire de linge : quand déposer, quand récupérer, où laver. */
export function LaundryView({ token, data, plan, nearby }: { token: string; data: Laundry; plan: LaundryStep[]; nearby: Record<string, Laundromat[]> }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Shirt className="h-4 w-4 text-primary" />Planning du linge (21 prochains jours)</CardTitle></CardHeader>
        {!data.partners.length ? <p className="p-5 text-sm text-muted-foreground">Ajoutez votre partenaire de linge ci-dessous : le planning « quand déposer, quand récupérer » se calcule alors à chaque départ.</p>
        : !plan.length ? <p className="p-5 text-sm text-muted-foreground">Aucun départ prévu dans les 21 prochains jours.</p> : (
          <ul className="divide-y divide-border/60">{plan.map((x, i) => (
            <li key={i} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><b>{x.listing}</b><span className="flex gap-1.5">{x.late && <Badge tone="red">En retard</Badge>}{x.too_short && !x.late && <Badge tone="orange">Délai trop court</Badge>}{x.partner && <Badge tone="gray">{x.partner}</Badge>}</span></div>
              <div className="mt-1 space-y-0.5 text-[13px] text-muted-foreground">
                <div>Départ <b className="text-foreground">{dayFr(x.out)}</b> : le linge sale est disponible{x.per_stay ? ` (${x.per_stay} parure${x.per_stay > 1 ? "s" : ""})` : ""}.</div>
                {x.drop_by && <div>À déposer au plus tard : <b className="text-foreground">{dayFr(x.drop_by)}</b></div>}
                {x.back_by ? <div>Linge propre de retour avant : <b className="text-foreground">{dayFr(x.back_by)}</b> (arrivée le {dayFr(x.next_in!)})</div> : <div>Pas d&apos;arrivée connue ensuite : aucune urgence.</div>}
                {x.too_short && <div className="text-orange-700">Le délai de lavage ({x.turnaround} j) est plus long que le temps disponible : prévoyez un lavage express ou un second jeu de linge.</div>}
              </div>
            </li>))}</ul>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        {data.partners.map((p) => (
          <Card key={p.id}>
            <CardHeader><CardTitle>{p.name}</CardTitle><Badge tone="blue">{KIND[p.kind] ?? p.kind}</Badge></CardHeader>
            <div className="space-y-3 p-5">
              <details><summary className="cursor-pointer text-[13px] font-medium text-primary">Modifier</summary><div className="mt-3"><PartnerForm token={token} p={p} /></div></details>
              <div className="flex flex-wrap gap-2">
                <form action={partnerLaundrySendAction.bind(null, token, p.id)}><button className="flex h-9 items-center gap-1.5 rounded-lg border border-primary px-3 text-[13px] font-semibold text-primary"><Send className="h-3.5 w-3.5" />Lui envoyer le planning (14 jours)</button></form>
                <form action={partnerLaundryDeleteAction.bind(null, token, p.id)}><button className="h-9 rounded-lg border border-border px-3 text-[13px] font-medium text-muted-foreground">Retirer</button></form>
              </div>
            </div>
          </Card>))}
        {data.partners.length < 5 && (
          <Card><CardHeader><CardTitle>Ajouter un partenaire de linge</CardTitle></CardHeader><div className="p-5"><PartnerForm token={token} /></div></Card>
        )}
      </div>

      {data.listings.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" />Où laver : par logement</CardTitle></CardHeader>
          <ul className="divide-y divide-border/60">{data.listings.map((l) => (
            <li key={l.id} className="space-y-2 px-5 py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><b>{l.name}</b>
                {data.partners.length > 0 && <form action={partnerListingLaundryAction.bind(null, token, l.id)} className="flex gap-2"><select name="laundry" defaultValue={l.laundry_id ?? ""} className="h-9 rounded-lg border border-border bg-white px-2 text-[13px]"><option value="">Premier partenaire</option>{data.partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="h-9 rounded-lg border border-border px-3 text-[13px] font-medium">Choisir</button></form>}
              </div>
              {(nearby[l.id] ?? []).length > 0 ? (
                <ul className="space-y-1 text-[13px] text-muted-foreground">{nearby[l.id]!.map((n, i) => <li key={i}><b className="text-foreground">{n.name}</b> · {n.kind} · {n.km} km{n.address ? ` · ${n.address}` : ""}{n.hours ? ` · ${n.hours}` : ""}</li>)}</ul>
              ) : <p className="text-[13px] text-muted-foreground">Aucune laverie trouvée près de ce logement (adresse non localisée ou service indisponible).</p>}
            </li>))}</ul>
          <p className="px-5 pb-4 text-[11px] text-muted-foreground">Laveries proches : données © contributeurs OpenStreetMap, à vérifier avant de s&apos;y rendre.</p>
        </Card>
      )}
    </div>
  );
}
