import "@/components/landing/landing.css";
import Image from "next/image";
import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { PHOTOS, type Photo } from "@/components/landing/photos";
import { FOCUS, H2 } from "@/components/landing/ui";
import { ProcessSteps } from "@/components/sections/process-steps";
import { CtaBand } from "@/components/sections/cta-band";

export const metadata = buildMetadata({
  title: "Nos services de nettoyage à Pontoise et en Île-de-France",
  description:
    "Bureaux, commerces, parties communes, hôtels, restaurants, vitres, fin de chantier et véhicules de société : les prestations de nettoyage de PCE Facility Service pour les professionnels.",
  path: "/services"
});

type Item = { href: string; title: string; text: string; photo: Photo; staged?: boolean };

const L = "/media/photos/landing";
const groups: { id: string; title: React.ReactNode; items: Item[] }[] = [
  {
    id: "reguliers",
    title: <>Vos locaux, <em>toute l&apos;année.</em></>,
    items: [
      { href: "/nettoyage-bureaux", title: "Bureaux", text: "Postes, sols, cuisine et sanitaires, avant l'arrivée de vos équipes.", photo: PHOTOS.bureau },
      { href: "/nettoyage-commerces", title: "Commerces", text: "Surface de vente, vitrine et réserve, avant l'ouverture.", photo: PHOTOS.presentoirs },
      { href: "/services/parties-communes", title: "Parties communes", text: "Halls, escaliers, ascenseurs et locaux poubelles.", photo: { src: "/media/photos/equipe/autolaveuse.webp", alt: "Un intervenant conduit une autolaveuse dans un couloir", position: "50% 30%" }, staged: true },
      { href: "/menage-airbnb", title: "Locations courte durée", text: "Pour les conciergeries et gestionnaires, entre deux séjours.", photo: PHOTOS.parc },
      { href: "/nettoyage-hotels", title: "Hôtels", text: "Chambres, réception et circulations.", photo: PHOTOS.chambre },
      { href: "/nettoyage-restaurants", title: "Restaurants", text: "Salle, sanitaires et sols, autour de votre service.", photo: PHOTOS.table }
    ]
  },
  {
    id: "ponctuels",
    title: <>Pour un besoin <em>précis.</em></>,
    items: [
      { href: "/nettoyage-vitrerie", title: "Vitres et vitrines", text: "Intérieur et extérieur, à la fréquence utile.", photo: PHOTOS.equipe },
      { href: "/nettoyage-automobile", title: "Véhicules de société", text: "Voitures, utilitaires et avions, sur votre site.", photo: PHOTOS.bmw },
      { href: "/services/desinfection", title: "Désinfection", text: "Sanitaires, poignées et points de contact.", photo: PHOTOS.sanitaires },
      { href: "/apres-chantier", title: "Après travaux", text: "Poussière, traces et résidus, avant la livraison.", photo: PHOTOS.parquet },
      { href: "/remise-en-etat", title: "Remise en état", text: "Départ de locataire, reprise de local, grand nettoyage.", photo: { src: `${L}/bureau-sol-brillant.webp`, alt: "Sol sombre d'un bureau, propre et brillant" } },
      { href: "/conciergerie-entreprise", title: "Conciergerie d'entreprise", text: "Consommables, plantes, décoration et petits services.", photo: PHOTOS.salon }
    ]
  }
];

export default function ServicesPage() {
  return (
    <div className="bg-white text-ink">
      <PageHero
        flush
        title="Nos services"
        description="Le nettoyage de vos locaux, de vos logements gérés et de vos véhicules. Un seul interlocuteur, du devis au suivi."
        breadcrumbs={[{ label: "Accueil", href: "/" }, { label: "Nos services" }]}
        actions={
          <>
            <Link href="/devis" className="btn-primary">Demander un devis</Link>
            <Link href="/contact" className="btn-secondary">Être rappelé</Link>
          </>
        }
      />
      {groups.map((group, index) => (
        <section key={group.id} aria-labelledby={group.id} className={index ? "bg-[#f7f9fd]" : undefined}>
          <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24">
            <h2 id={group.id} className={H2}>{group.title}</h2>
            <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:mt-14 lg:grid-cols-3">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={`group block rounded-[20px] ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[#dbe6fc] sm:rounded-[28px]">
                      <Image src={item.photo.src} alt={item.photo.alt} fill sizes="(min-width: 1024px) 430px, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none" style={{ objectPosition: item.photo.position }} />
                      {item.staged ? <span className="absolute bottom-3 left-3 rounded-full bg-[#0b1730]/80 px-3 py-1 text-xs text-white">Image d&apos;illustration</span> : null}
                    </div>
                    <h3 className="mt-4 text-lg font-bold leading-snug tracking-tight transition-colors group-hover:text-[#1d6fe0] sm:text-2xl">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#475467] sm:text-lg">{item.text}</p>
                  </Link>
                </li>
              ))}
            </ul>
            {index === 0 ? (
              <p className="mt-12 text-lg text-[#475467]">
                Plusieurs sites ou un passage régulier ?{" "}
                <Link href="/services/entretien-regulier" className="font-semibold text-[#1559bd] underline underline-offset-4">Voir le contrat d&apos;entretien</Link>
              </p>
            ) : null}
          </div>
        </section>
      ))}
      <ProcessSteps />
      <CtaBand />
    </div>
  );
}
