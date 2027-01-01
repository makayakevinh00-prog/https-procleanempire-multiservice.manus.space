import "@/components/landing/landing.css";
import Image from "next/image";
import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { H2 } from "@/components/landing/ui";
import { YoutubeVideoCard } from "@/components/ui/youtube-video-card";
import { ProcessSteps } from "@/components/sections/process-steps";
import { CtaBand } from "@/components/sections/cta-band";
import { teamPageContent } from "@/lib/content/phase2";

export const metadata = buildMetadata({
  title: "L'équipe de nettoyage PCE Facility Service à Pontoise",
  description:
    "Rencontrez l'équipe de PCE Facility Service, entreprise de nettoyage à Pontoise : fondateur, intervenants et méthode de travail dans le Val-d'Oise et à Paris.",
  path: "/equipe"
});

export default function EquipePage() {
  const { founder, rules, videoUrl } = teamPageContent;
  return (
    <div className="bg-white text-ink">
      <PageHero
        flush
        title="Notre équipe"
        description="Les personnes qui entretiennent vos locaux, et celle que vous appelez quand vous avez une question."
        breadcrumbs={[{ label: "Accueil", href: "/" }, { label: "Équipe" }]}
        actions={
          <>
            <Link href="/devis" className="btn-primary">Demander un devis</Link>
            <Link href="/contact" className="btn-secondary">Nous contacter</Link>
          </>
        }
      />
      <section className="mx-auto grid max-w-[1400px] gap-10 px-6 py-16 md:px-12 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center lg:gap-16" aria-labelledby="fondateur">
        <div className="relative aspect-[4/5] max-w-sm overflow-hidden rounded-[28px] bg-[#dbe6fc]">
          <Image src={founder.photo} alt="Kevinh Makaya Mateve, fondateur de PCE Facility Service" fill sizes="(min-width: 1024px) 384px, 90vw" className="object-cover object-[50%_12%]" />
        </div>
        <div>
          <h2 id="fondateur" className={H2}>{founder.name}</h2>
          <p className="mt-3 text-xl font-semibold text-[#1d6fe0]">{founder.role}</p>
          {founder.text.map((paragraph) => (
            <p key={paragraph} className="mt-6 max-w-2xl text-lg leading-relaxed text-[#475467]">{paragraph}</p>
          ))}
        </div>
      </section>
      <section className="lp-night bg-[#0b1730] text-white" aria-labelledby="terrain">
        <div className="mx-auto grid max-w-[1400px] gap-10 px-6 py-16 md:px-12 md:py-24 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-center lg:gap-16">
          <div>
            <h2 id="terrain" className={H2}>
              Sur <em>le terrain.</em>
            </h2>
            <dl className="mt-8 border-b border-white/15">
              {rules.map((rule) => (
                <div key={rule.title} className="border-t border-white/15 py-5">
                  <dt className="text-xl font-bold tracking-tight">{rule.title}</dt>
                  <dd className="mt-1 text-lg leading-relaxed text-slate-300">{rule.text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="w-full max-w-xs overflow-hidden rounded-[28px] lg:justify-self-end">
            <YoutubeVideoCard youtubeUrl={videoUrl} title="Notre équipe au travail" aspect="aspect-[9/16]" />
          </div>
        </div>
      </section>
      <ProcessSteps />
      <CtaBand />
    </div>
  );
}
