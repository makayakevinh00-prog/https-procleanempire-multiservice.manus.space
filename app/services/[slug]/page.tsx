import { buildMetadata } from "@/lib/site";
import { services, STANDALONE_PAGES } from "@/lib/data";
import { ServiceLanding } from "@/components/pages/service-landing";

type Params = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  // Les prestations ayant leur propre page sont redirigées (next.config.ts) : pas de page en double.
  return services.filter((service) => !STANDALONE_PAGES.has(service.slug)).map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const service = services.find((item) => item.slug === slug);

  if (!service) {
    return buildMetadata({
      title: "Service introuvable",
      description: "Le service demandé est introuvable.",
      path: `/services/${slug}`
    });
  }

  // Ces services ont leur propre page : on la désigne comme canonique (évite le contenu dupliqué).
  return buildMetadata({
    title: `${service.title} à Pontoise et en Île-de-France`,
    description: `${service.shortDescription} PCE Facility Service, entreprise de nettoyage à Pontoise (Val-d'Oise), intervient aussi à Paris. Devis sous 24 h.`,
    path: STANDALONE_PAGES.has(service.slug) ? `/${service.slug}` : `/services/${service.slug}`
  });
}

export default async function ServiceDetailPage({ params }: Params) {
  const { slug } = await params;
  return <ServiceLanding slug={slug} path={`/services/${slug}`} />;
}
