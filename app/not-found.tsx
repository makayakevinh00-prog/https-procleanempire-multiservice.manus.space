import "@/components/landing/landing.css";
import Link from "next/link";
import { SceneHero } from "@/components/landing/scene-hero";

export default function NotFoundPage() {
  return (
    <SceneHero>
      <p className="text-sm font-semibold text-[#8fbcff]">Erreur 404</p>
      <h1 className="lp-serif mt-4 text-[2.5rem] leading-[1.03] sm:text-6xl">Page introuvable</h1>
      <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-200">
        La page demandée n&apos;existe pas ou a été déplacée. Revenez à l&apos;accueil ou demandez directement un devis.
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/" className="btn-secondary">
          Retour à l&apos;accueil
        </Link>
        <Link href="/devis" className="btn-pill min-h-12">
          Demander un devis
        </Link>
      </div>
    </SceneHero>
  );
}
