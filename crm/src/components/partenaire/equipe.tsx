import { ShieldCheck, UserPlus, Home } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { partnerTeamAddAction, partnerTeamDocAddAction, partnerTeamDocRemoveAction, partnerTeamListingAction, partnerTeamSettingsAction, partnerTeamStatusAction } from "@/app/actions/nettoyeur";

export type Team = {
  settings: { require_identity: boolean; require_training: boolean };
  listings: { id: string; name: string; own_team: boolean }[];
  members: { id: string; kind: "independant" | "entreprise"; name: string; email: string; phone: string | null; siret: string; siret_verified: boolean; status: string; identity: string; trained: boolean; online: boolean; last_seen_at: string | null; jobs_done: number; docs: { id: string; kind: string; label: string | null; expires_on: string | null; expired: boolean; soon: boolean }[] }[];
};
const DOC: Record<string, string> = { urssaf: "Attestation de vigilance URSSAF", rc: "Assurance responsabilité civile", kbis: "Kbis / attestation d'activité", autre: "Autre pièce" };
const ID_LABEL: Record<string, [string, "green" | "orange" | "red" | "gray"]> = { verifie: ["Identité vérifiée", "green"], en_cours: ["Identité en cours", "orange"], a_verifier: ["Identité à faire", "orange"], echec: ["Identité refusée", "red"], non_requis: ["Identité non exigée", "gray"] };
const inp = "h-10 w-full rounded-lg border border-border bg-white px-3 text-[14px]";
const frDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Équipe propre de la conciergerie ou du propriétaire : membres, état de vérification, pièces, logements en équipe propre. */
export function TeamView({ token, team }: { token: string; team: Team }) {
  const hasActive = team.members.some((m) => m.status === "actif");
  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-primary" />Inviter une entreprise de ménage ou un indépendant</CardTitle></CardHeader>
          <form action={partnerTeamAddAction.bind(null, token)} className="grid gap-3 p-5 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="mb-1 block text-[13px] font-medium">Type</span>
              <select name="kind" defaultValue="independant" className={inp}><option value="independant">Indépendant (auto-entrepreneur)</option><option value="entreprise">Entreprise de nettoyage</option></select></label>
            <label className="block"><span className="mb-1 block text-[13px] font-medium">Nom ou raison sociale *</span><input name="name" required minLength={2} className={inp} /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-medium">SIRET * (contrôlé automatiquement)</span><input name="siret" required inputMode="numeric" className={inp} placeholder="14 chiffres" /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-medium">E-mail *</span><input name="email" type="email" required className={inp} /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-medium">Téléphone</span><input name="phone" inputMode="tel" className={inp} /></label>
            <button className="h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground sm:col-span-2">Inviter par e-mail</button>
            <p className="text-xs text-muted-foreground sm:col-span-2">Il reçoit un lien, se connecte par code e-mail et utilise l&apos;application PCE. Il ne voit que VOS ménages. Vous le payez vous-même.</p>
          </form>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />Vérifications exigées</CardTitle></CardHeader>
          <form action={partnerTeamSettingsAction.bind(null, token)} className="space-y-3 p-5 text-sm">
            <label className="flex items-start gap-2"><input type="checkbox" name="require_identity" defaultChecked={team.settings.require_identity} className="mt-1" /><span><b>Vérification d&apos;identité</b> (pièce d&apos;identité et selfie, 2 minutes). Recommandé : rien n&apos;est conservé, seulement le résultat.</span></label>
            <label className="flex items-start gap-2"><input type="checkbox" name="require_training" defaultChecked={team.settings.require_training} className="mt-1" /><span><b>Formation ProClean</b> (révision puis tests) avant d&apos;accepter un ménage.</span></label>
            <p className="text-xs text-muted-foreground">Le SIRET est toujours contrôlé dans l&apos;annuaire officiel. Les pièces (attestation URSSAF, assurance) se suivent par membre ci-dessous.</p>
            <button className="h-10 rounded-xl border border-primary px-4 text-sm font-semibold text-primary">Enregistrer</button>
          </form>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Mon équipe ({team.members.length})</h2>
        {!team.members.length ? <Card><p className="p-6 text-center text-sm text-muted-foreground">Aucun membre pour l&apos;instant. Ajoutez votre premier nettoyeur ci-dessus.</p></Card> : (
          <div className="grid gap-4 xl:grid-cols-2">{team.members.map((m) => { const id = ID_LABEL[m.identity] ?? ID_LABEL.a_verifier!; return (
            <Card key={m.id}>
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><div className="truncate text-[16px] font-semibold">{m.name}</div><div className="truncate text-xs text-muted-foreground">{m.kind === "entreprise" ? "Entreprise" : "Indépendant"} · {m.email}{m.phone ? ` · ${m.phone}` : ""}</div></div>
                  <Badge tone={m.status === "actif" ? (m.online ? "green" : "blue") : "red"}>{m.status === "actif" ? (m.online ? "En ligne" : "Actif") : "Suspendu"}</Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={m.siret_verified ? "green" : "orange"}>{m.siret_verified ? "SIRET vérifié" : "SIRET à confirmer"}</Badge>
                  <Badge tone={id[1]}>{id[0]}</Badge>
                  <Badge tone={m.trained ? "green" : "gray"}>{m.trained ? "Formé" : team.settings.require_training ? "Formation à faire" : "Formation non exigée"}</Badge>
                  <Badge tone="gray">{m.jobs_done} ménage{m.jobs_done > 1 ? "s" : ""} fait{m.jobs_done > 1 ? "s" : ""}</Badge>
                </div>
                <div>
                  <div className="mb-1 text-[13px] font-medium">Pièces</div>
                  {!m.docs.length ? <p className="text-xs text-muted-foreground">Aucune pièce suivie.</p> : (
                    <ul className="space-y-1">{m.docs.map((d) => (
                      <li key={d.id} className="flex items-center gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate">{DOC[d.kind] ?? d.kind}{d.label ? ` · ${d.label}` : ""}</span>
                        {d.expires_on && <Badge tone={d.expired ? "red" : d.soon ? "orange" : "green"}>{d.expired ? "Expirée" : d.soon ? "Expire bientôt" : "Valable"} · {frDate(d.expires_on)}</Badge>}
                        <form action={partnerTeamDocRemoveAction.bind(null, token, d.id)}><button className="text-xs text-muted-foreground underline">Retirer</button></form></li>))}</ul>
                  )}
                  <details className="mt-2"><summary className="cursor-pointer text-[13px] font-medium text-primary">Ajouter une pièce reçue</summary>
                    <form action={partnerTeamDocAddAction.bind(null, token, m.id)} className="mt-2 grid gap-2 sm:grid-cols-3">
                      <select name="kind" defaultValue="urssaf" className={inp}>{Object.entries(DOC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      <input name="label" maxLength={80} placeholder="Précision (facultatif)" className={inp} />
                      <label className="block"><span className="text-[11px] text-muted-foreground">Valable jusqu&apos;au</span><input name="expires_on" type="date" className={inp} /></label>
                      <button className="h-10 rounded-lg border border-primary text-sm font-semibold text-primary sm:col-span-3">Enregistrer la pièce</button>
                    </form></details>
                </div>
                <form action={partnerTeamStatusAction.bind(null, token, m.id, m.status !== "actif")}><button className="h-9 rounded-lg border border-border px-3 text-[13px] font-medium">{m.status === "actif" ? "Suspendre" : "Réactiver"}</button></form>
              </div>
            </Card>); })}</div>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Home className="h-4 w-4 text-primary" />Logements en équipe propre</CardTitle></CardHeader>
        <div className="p-5">
          <p className="mb-3 text-sm text-muted-foreground">Un logement en équipe propre : ses ménages ne sont proposés qu&apos;à votre équipe. ProClean ne les facture pas et ne paie pas les nettoyeurs : vous les payez directement. Les autres logements restent servis par le réseau ProClean au tarif habituel.</p>
          {!team.listings.length ? <p className="text-sm text-muted-foreground">Aucun logement.</p> : (
            <ul className="divide-y divide-border/60">{team.listings.map((l) => (
              <li key={l.id} className="flex flex-col gap-2 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3"><span className="min-w-0 truncate font-medium">{l.name}</span>
                <span className="flex items-center justify-between gap-2"><Badge tone={l.own_team ? "blue" : "gray"}>{l.own_team ? "Équipe propre" : "Réseau ProClean"}</Badge>
                  <form action={partnerTeamListingAction.bind(null, token, l.id, !l.own_team)}><button disabled={!l.own_team && !hasActive} title={!l.own_team && !hasActive ? "Ajoutez d'abord un membre actif" : undefined} className="h-11 rounded-lg border border-border px-3 text-[13px] font-medium disabled:opacity-50">{l.own_team ? "Remettre sur le réseau" : "Passer en équipe propre"}</button></form></span></li>))}</ul>
          )}
        </div>
      </Card>
    </div>
  );
}
