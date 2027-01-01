import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { GalleryFilterGrid } from "@/components/phase2/gallery-filter-grid";

export const metadata = buildMetadata({
  title: "Photos de nos chantiers de nettoyage à Pontoise et en Île-de-France",
  description:
    "Photos des interventions de PCE Facility Service, entreprise de nettoyage à Pontoise : bureaux, restaurants, hôtels, vitrerie, après chantier et avant/après en Île-de-France.",
  path: "/galerie"
});

export default function GaleriePage() {
  return (
    <>
      <PageHero
        flush
        title="Nos photos"
        description="Nos interventions, par type de lieu. Jugez par vous-même."
        breadcrumbs={[
          { label: "Accueil", href: "/" },
          { label: "Galerie" }
        ]}
        actions={
          <>
            <Link href="/realisations" className="btn-secondary">
              Voir les réalisations
            </Link>
            <Link href="/devis" className="btn-primary">
              Demander un devis
            </Link>
          </>
        }
      />
      <GalleryFilterGrid />
    </>
  );
}
