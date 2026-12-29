import Link from "next/link";
import { initials } from "@/lib/field-ui";
import { isToken } from "@/lib/agent";
import { Logo3D } from "@/components/crm/logo-3d";
import { AvatarImg } from "@/components/agent/avatar";

/** En-tête : nom de l'entreprise à gauche, initiales de l'agent à droite (mène au profil). */
export function AgentHeader({ token, name, title, sub, base = "agent", right }: { token: string; name: string; title: string; sub?: string; base?: "agent" | "nettoyeur"; right?: React.ReactNode }) {
  return (
    <header className="mb-4">
      <div className="flex items-center justify-between">
        {base === "nettoyeur" ? (
          <span className="a-logo flex items-center"><Logo3D /><span className="a-brand text-[21px] leading-none">ProClean<span className="a-brand-sub mt-1 block text-[10px] text-[var(--a-mute)]">Empire</span></span></span>
        ) : <span className="text-[26px] font-extrabold tracking-tight text-[var(--a-pri)]">ProClean</span>}
        <div className="flex items-center gap-3">{right}<Link href={`/${base}/${token}/profil`} aria-label="Profil" className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--a-soft)] bg-[var(--a-card)] text-[15px] font-extrabold text-[var(--a-pri)]">{initials(name)}{isToken(token) && <AvatarImg token={token} base={base} />}</Link></div>
      </div>
      <h1 className="mt-2 text-[32px] font-extrabold leading-tight tracking-tight">{title}</h1>
      {sub && <p className="text-[15px] text-[var(--a-mute)]">{sub}</p>}
    </header>
  );
}
