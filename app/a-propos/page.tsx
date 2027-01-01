import Image from "next/image";
import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { H2, LINK } from "@/components/landing/ui";
import { ProcessSteps } from "@/components/sections/process-steps";
import { CtaBand } from "@/components/sections/cta-band";

export const metadata = buildMetadata({
  title: "À propos de PCE Facility Service, entreprise de nettoyage à Pontoise",
  description:
    "PCE Facility Service, entreprise de nettoyage installée à Pontoise : interlocuteur unique, suivi personnalisé et réactivité pour les entreprises et bailleurs du Val-d'Oise et de Paris.",
  path: "/a-propos"
});

export default function AboutPage() {
  return (
    <>
      <PageHero
        flush
        title="Une entreprise de nettoyage de Pontoise, pour les professionnels"
        description="Nous entretenons les locaux, les logements gérés et les véhicules des entreprises du Val-d'Oise et de Paris."
        breadcrumbs={[
          { label: "Accueil", href: "/" },
          { label: "À propos" }
        ]}
        actions={
          <>
            <Link href="/devis" className="btn-primary">
              Demander un devis
            </Link>
            <Link href="/contact" className="btn-secondary">
              Nous contacter
            </Link>
          </>
        }
      />
      <section className="mx-auto grid max-w-[1400px] gap-10 px-6 py-16 md:px-12 md:py-24 lg:grid-cols-2 lg:items-center lg:gap-16">
        <div>
          <h2 className={H2}>
            Un seul numéro <em>à appeler.</em>
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#475467]">
            Un prestataire de nettoyage ne devrait pas vous donner de travail. La même personne visite vos locaux, rédige le devis et suit les passages.
          </p>
          <ul className="mt-8 border-b border-[#1e3a6e]/15">
            {["Un prix fixe, après une visite gratuite", "Des passages calés sur vos horaires", "Un contrat qui s'ajuste quand votre activité change", "Une facture par mois, même pour plusieurs sites"].map((line) => (
              <li key={line} className="border-t border-[#1e3a6e]/15 py-5 text-xl font-semibold tracking-tight">{line}</li>
            ))}
          </ul>
          <Link href="/equipe" className={`${LINK} mt-8 text-[#1e3a6e]`}>Rencontrer l&apos;équipe</Link>
        </div>
        <Image
          src="/media/photos/visite/vitrine.webp"
          alt="Un intervenant en tenue nettoie les étagères en verre d'une vitrine"
          width={1280}
          height={960}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="aspect-[4/3] w-full rounded-[28px] object-cover"
        />
      </section>
      <ProcessSteps />
      <CtaBand />
    </>
  );
}
