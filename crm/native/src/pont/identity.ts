import { appelle } from "./actions";
import { ecranCourant } from "./ecran";
export type CleanerIdentity = { id: string; name: string; email: string; status: string; session_id: string | null; verified_at: string | null };
/** Sur le site, la page interroge Stripe ; ici, c'est le serveur du site qui le fait (la clé Stripe n'est jamais dans l'application). */
export async function syncIdentity(_id: string, _session: string): Promise<string> {
  const token = /[0-9a-f]{64}/.exec(ecranCourant()?.path ?? "")?.[0] ?? "";
  const r = await appelle("identityStatus", [token]);
  if (typeof r !== "string") throw new Error("Statut indisponible");
  return r;
}
