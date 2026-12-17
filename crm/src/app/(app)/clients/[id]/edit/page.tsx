import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/crm/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { ClientForm } from "@/components/crm/client-form";
import { updateClientAction } from "@/app/actions/clients";
import type { Client } from "@/lib/domain/types";
import { Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/crm/confirm-action";
import { archiveClientAction, deleteClientAction } from "@/app/actions/manage";
import { clientImpact } from "@/lib/impact";

export default async function EditClientPage({ params }: { params: { id: string } }) {
  const { data } = await createClient().from("clients").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  // « Même entreprise que » : proposé seulement quand la base connaît le lien entre fiches.
  const linkable = "same_as" in data;
  const others = linkable ? ((await createClient().from("clients").select("id, name").neq("id", params.id).order("name")).data ?? []) : undefined;
  const impact = await clientImpact(params.id);
  const reservedName = data.is_reserved ? data.name : null;
  const archived = data.status === "inactif";
  return (
    <>
      <PageHeader title={`Modifier — ${data.name}`} />
      <Card><CardContent>
        <ClientForm action={updateClientAction.bind(null, params.id)} client={data as unknown as Client} submitLabel="Enregistrer" others={others} />
      </CardContent></Card>
      <Card className="mt-6 border-red-200/70">
        <CardContent className="flex flex-wrap items-center gap-3 pt-6">
          <ConfirmAction action={archiveClientAction.bind(null, params.id, !archived)} label={archived ? "Réactiver le client" : "Archiver le client"} variant="outline"
            title={archived ? "Réactiver ce client ?" : "Archiver ce client ?"}
            description={archived ? "Le client reprend sa place dans les listes." : "Le client disparaît des listes et des factures automatiques, mais tout son historique et ses factures restent consultables. C'est réversible."}
            confirmLabel={archived ? "Réactiver" : "Archiver"} reservedName={reservedName} />
          {impact.issued > 0 ? (
            <p className="max-w-xl text-sm text-slate-600"><Trash2 className="mr-1 inline h-4 w-4 text-slate-400" />Suppression impossible : <b>{impact.issued} facture(s) émise(s)</b> doivent être conservées (obligation légale). Archivez le client à la place.</p>
          ) : (
            <ConfirmAction action={deleteClientAction.bind(null, params.id)} label="Supprimer le client" variant="outline" className="border-red-300 text-red-700 hover:bg-red-50"
              title={`Supprimer ${data.name} ?`}
              description={<>Seront supprimés définitivement : <b>{impact.quotes} devis</b>, <b>{impact.drafts} brouillon(s) de facture</b>, <b>{impact.contracts} contrat(s)</b>, <b>{impact.sites} site(s)</b>, <b>{impact.missions} mission(s)</b> et <b>{impact.interactions} ligne(s) d&apos;historique</b>. Une trace reste dans le Journal.</>}
              confirmLabel="Oui, tout supprimer" reservedName={reservedName} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
