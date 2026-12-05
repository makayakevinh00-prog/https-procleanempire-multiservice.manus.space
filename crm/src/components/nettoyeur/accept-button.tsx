"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cleanerAcceptInlineAction } from "@/app/actions/nettoyeur";

/** « J'accepte » : si l'acceptation est refusée (identité non vérifiée, formation…), le message reste ici, sur la carte, avec le bouton pour régler le problème — rien dans l'adresse de la page. */
export function AcceptButton({ token, jobId }: { token: string; jobId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<{ text: string; fix?: "identite" | "formation" } | null>(null);
  const go = () => start(async () => {
    setErr(null);
    const r = await cleanerAcceptInlineAction(token, jobId);
    if (r.ok) { router.push(`/nettoyeur/${token}/missions?ok=${encodeURIComponent("Ménage accepté. L'adresse et les consignes sont maintenant visibles.")}`); return; }
    setErr({ text: r.error ?? "Impossible d'accepter ce ménage.", fix: r.fix });
  });
  return (
    <div className="space-y-2">
      <button type="button" onClick={go} disabled={pending} className="h-14 w-full rounded-2xl bg-[var(--a-pri)] text-lg font-extrabold text-white active:opacity-90 disabled:opacity-60">{pending ? "…" : "J'accepte"}</button>
      {err && (
        <div role="alert" className="col-span-2 space-y-2 rounded-2xl bg-[var(--a-badbg)] p-3 text-[14px] font-semibold text-[var(--a-bad)]">
          <p>{err.text}</p>
          {err.fix && <Link href={`/nettoyeur/${token}/${err.fix === "identite" ? "identite" : "formation"}`} className="inline-flex h-11 items-center rounded-xl bg-[var(--a-bad)] px-4 text-[14px] font-extrabold text-white">{err.fix === "identite" ? "Vérifier maintenant" : "Continuer la formation"}</Link>}
        </div>
      )}
    </div>
  );
}
