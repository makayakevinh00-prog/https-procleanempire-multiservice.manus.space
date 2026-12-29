import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { QuoteForm } from "@/components/forms/quote-form";

export const metadata = buildMetadata({
  title: "Devis de nettoyage gratuit à Pontoise, Val-d'Oise et Paris",
  description:
    "Devis gratuit sous 24 h pour le nettoyage de bureaux, commerces, remise en état ou detailing à Pontoise, dans le Val-d'Oise et à Paris, et pour le ménage Airbnb à Paris.",
  path: "/devis"
});

export default function QuotePage() {
  return (
    <>
      <PageHero
        title="Demander un devis"
        description="Décrivez vos besoins et recevez une proposition claire, adaptée à vos locaux et à votre rythme d'exploitation."
        breadcrumbs={[
          { label: "Accueil", href: "/" },
          { label: "Devis" }
        ]}
        actions={
          <Link href="/contact#rappel" className="btn-secondary">
            Préférer un rappel téléphonique
          </Link>
        }
      />
      <section className="section pt-0">
        <QuoteForm />
      </section>
    </>
  );
}
