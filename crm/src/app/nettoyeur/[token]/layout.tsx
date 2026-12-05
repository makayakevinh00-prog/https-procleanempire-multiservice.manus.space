import { isToken } from "@/lib/agent";
import { FIELD_CSS } from "@/components/agent/theme";
import { Suspense } from "react";
import { CleanerTabs } from "@/components/agent/cleaner-tabs";
import { CleanerTopBar } from "@/components/nettoyeur/top-bar";
import { CleanerDock } from "@/components/agent/cleaner-dock";
import { agentPrefs } from "@/lib/agent";

export default function CleanerLayout({ children, params }: { children: React.ReactNode; params: { token: string } }) {
  return (
    <div className="agent-app min-h-screen bg-[var(--a-bg)] text-[var(--a-ink)]" data-theme={agentPrefs().theme} lang="fr">
      <style dangerouslySetInnerHTML={{ __html: FIELD_CSS }} />
      <div className="mx-auto max-w-md px-4 pb-32 pt-5">
        {/* Cause (18) : le logo, le statut et la photo étaient dessinés page par page (et absents de la moitié des pages) : la barre est maintenant ici, la même partout. */}
        {isToken(params.token) && <Suspense fallback={<div className="mb-3 h-12" />}><CleanerTopBar token={params.token} /></Suspense>}
        {children}
      </div>
      {isToken(params.token) && <Suspense fallback={<CleanerTabs token={params.token} />}><CleanerDock token={params.token} /></Suspense>}
    </div>
  );
}
