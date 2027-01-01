import "@/components/landing/landing.css";
import Image from "next/image";
import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { BeforeAfter } from "@/components/landing/before-after";
import { H2, LINK } from "@/components/landing/ui";
import { RealisationsVideos } from "@/components/phase2/realisations-videos";
import { ProcessSteps } from "@/components/sections/process-steps";
import { CtaBand } from "@/components/sections/cta-band";

export const metadata = buildMetadata({
  title: "Réalisations de nettoyage à Pontoise et en Île-de-France",
  description:
    "Réalisations de PCE Facility Service à Pontoise et en Île-de-France : boutiques, bureaux, logements en location courte durée, véhicules de société et avions, en photos et en vidéo.",
  path: "/realisations"
});

const jobs = [
  { src: "/media/photos/visite/avion.webp", alt: "Mains gantées essuyant un tableau de bord d'avion à la microfibre", title: "Avion, intérieur", text: "Tableau de bord et écrans essuyés à la microfibre, sans ruissellement." },
  { src: "/media/photos/visite/vitrine.webp", alt: "Un intervenant nettoie les étagères en verre d'une vitrine", title: "Boutique, vitrines", text: "Étagères en verre et présentoirs, avant l'ouverture." },
  { src: "/media/photos/landing/appart-salon-large.webp", alt: "Grand salon haussmannien prêt pour l'arrivée des voyageurs", title: "Location courte durée", text: "Logement remis en ordre entre deux séjours." },
  { src: "/media/photos/visite/voiture.webp", alt: "Un intervenant nettoie une banquette de voiture à l'injecteur-extracteur", title: "Véhicule, sièges", text: "Banquette en tissu lavée à l'injecteur-extracteur." },
  { src: "/media/photos/visite/bureau-canape.webp", alt: "Bureau avec parquet propre, armoire et canapé gris", title: "Bureau", text: "Sols, mobilier et coin d'attente." },
  { src: "/media/photos/visite/sanitaires-blancs.webp", alt: "Sanitaires blancs, lavabo et sol propres", title: "Sanitaires", text: "Cuvette, lavabo, robinetterie et sol désinfectés." }
];

export default function RealisationsPage() {
  return (
    <div className="bg-white text-ink">
      <PageHero
        flush
        title="Nos réalisations"
        description="Des boutiques, des bureaux, des logements, des véhicules et même des avions. Voici notre travail en images."
        breadcrumbs={[{ label: "Accueil", href: "/" }, { label: "Réalisations" }]}
        actions={
          <>
            <Link href="/devis" className="btn-primary">Demander un devis</Link>
            <Link href="/galerie" className="btn-secondary">Voir toutes les photos</Link>
          </>
        }
      />
      <section className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24" aria-labelledby="lieux">
        <h2 id="lieux" className={H2}>
          Chez nos <em>clients.</em>
        </h2>
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:mt-14 lg:grid-cols-3">
          {jobs.map((job) => (
            <li key={job.src}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[#dbe6fc] sm:rounded-[28px]">
                <Image src={job.src} alt={job.alt} fill sizes="(min-width: 1024px) 430px, 50vw" className="object-cover" />
              </div>
              <h3 className="mt-4 text-lg font-bold leading-snug tracking-tight sm:text-2xl">{job.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#475467] sm:text-lg">{job.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="bg-[#f7f9fd]" aria-labelledby="avant-apres">
        <div className="mx-auto grid max-w-[1400px] gap-10 px-6 py-16 md:px-12 md:py-24 lg:grid-cols-2 lg:items-center lg:gap-16">
          <BeforeAfter />
          <div>
            <h2 id="avant-apres" className={H2}>
              Le même siège, <em>nettoyé.</em>
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#475467]">
              Un cuir rouge devenu gris à force d&apos;usage. Déplacez le curseur pour voir la différence. Pour juger sur vos propres locaux, demandez un essai gratuit.
            </p>
            <Link href="/devis" className={`${LINK} mt-6 text-[#1e3a6e]`}>Demander un essai gratuit</Link>
          </div>
        </div>
      </section>
      <RealisationsVideos />
      <ProcessSteps />
      <CtaBand />
    </div>
  );
}
