import Link from "next/link";
import { agentClient, type CleanerOverview } from "@/lib/agent";
import { initials } from "@/lib/field-ui";
import { AvatarImg } from "@/components/agent/avatar";

/** Barre du haut identique sur toutes les pages de l'application nettoyeur : logo (retour à l'accueil), statut en ligne / hors ligne, photo (mène au profil). Si la lecture échoue, le logo seul s'affiche. */
export async function CleanerTopBar({ token }: { token: string }) {
  let o: CleanerOverview | null = null;
  try { const r = await agentClient().rpc("cleaner_overview", { p_token: token }); o = r.error ? null : (r.data as CleanerOverview); } catch { /* logo seul */ }
  return (
    <div className="mb-3 flex items-center justify-between">
      <Link href={`/nettoyeur/${token}`} className="text-[26px] font-extrabold tracking-tight text-[var(--a-pri)]">ProClean</Link>
      {o && (
        <div className="flex items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-[12px] font-extrabold uppercase tracking-wider ${o.online ? "bg-[var(--a-okbg)] text-[var(--a-ok)]" : "bg-[var(--a-card)] text-[var(--a-mute)]"}`}>{o.online ? "En ligne" : "Hors ligne"}</span>
          <Link href={`/nettoyeur/${token}/profil`} aria-label="Profil" className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--a-soft)] bg-[var(--a-card)] text-[15px] font-extrabold text-[var(--a-pri)]">{initials(o.name)}<AvatarImg token={token} base="nettoyeur" /></Link>
        </div>
      )}
    </div>
  );
}
