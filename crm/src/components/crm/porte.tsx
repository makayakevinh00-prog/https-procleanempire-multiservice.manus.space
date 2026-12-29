import { BrandBars } from "@/components/crm/brand-bars";
import { Logo3D } from "@/components/crm/logo-3d";
import { cn } from "@/lib/utils";

/**
 * Décor des pages de connexion : le logo en volume et le nom sur le bleu nuit de l'entreprise, le formulaire à côté.
 * Sur téléphone, le décor devient un bandeau en haut pour laisser le formulaire visible tout de suite.
 */
export function Porte({ theme, className, children }: { theme?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("pce-porte min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]", className)} data-theme={theme} lang="fr">
      <div className="pce-hero relative flex items-center gap-4 overflow-hidden px-5 pb-6 pt-[calc(1.25rem+env(safe-area-inset-top))] text-white lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:justify-center lg:gap-12 lg:p-12">
        <BrandBars className="pointer-events-none absolute -right-4 bottom-0 h-[85%] w-auto text-white opacity-[0.05]" />
        <Logo3D />
        <p className="relative lg:text-center">
          <span className="pce-brand block text-[26px] font-bold lg:text-[44px]">ProClean</span>
          <span className="pce-brand pce-brand-sub block text-[14px] font-semibold text-white/80 lg:mt-1 lg:text-[20px]">Empire</span>
        </p>
      </div>
      <div className="flex items-start justify-center lg:items-center">{children}</div>
    </div>
  );
}
