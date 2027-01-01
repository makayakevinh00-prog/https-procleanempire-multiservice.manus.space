import { BrandLockup } from "@/components/layout/brand-lockup";
import Link from "next/link";
import { siteConfig } from "@/lib/site";
import { legalInfo } from "@/lib/content/legal";
import { socialLinks } from "@/lib/content/phase3";

// Chaque adresse n'apparaît qu'une fois ; toutes les villes sont sur /zones-intervention.
const columns = [
  {
    title: "Prestations",
    links: [
      { label: "Bureaux", href: "/nettoyage-bureaux" },
      { label: "Commerces", href: "/nettoyage-commerces" },
      { label: "Parties communes", href: "/services/parties-communes" },
      { label: "Ménage Airbnb pour les pros", href: "/menage-airbnb" },
      { label: "Vitres et vitrines", href: "/nettoyage-vitrerie" },
      { label: "Véhicules de société", href: "/nettoyage-automobile" },
      { label: "Conciergerie d'entreprise", href: "/conciergerie-entreprise" },
      { label: "Tous nos services", href: "/services" }
    ]
  },
  {
    title: "Zones",
    links: [
      { label: "Pontoise", href: "/nettoyage-pontoise" },
      { label: "Cergy", href: "/entreprise-de-nettoyage-cergy" },
      { label: "Paris", href: "/nettoyage-paris" },
      { label: "Saint-Ouen-sur-Seine", href: "/nettoyage-saint-ouen" },
      { label: "Seine-Saint-Denis", href: "/entreprise-de-nettoyage-seine-saint-denis" },
      { label: "Toutes les zones", href: "/zones-intervention" }
    ]
  },
  {
    title: "Entreprise",
    links: [
      { label: "À propos", href: "/a-propos" },
      { label: "Notre équipe", href: "/equipe" },
      { label: "Réalisations", href: "/realisations" },
      { label: "Photos", href: "/galerie" },
      { label: "Vidéos", href: "/videos" },
      { label: "Blog", href: "/blog" },
      { label: "Devenir nettoyeur", href: "https://proclean-crm.vercel.app/nettoyeur" }
    ]
  },
  {
    title: "Contact",
    links: [
      { label: "Demander un devis", href: "/contact#devis" },
      { label: "Prendre rendez-vous", href: siteConfig.bookingUrl },
      { label: "Questions fréquentes", href: "/faq" },
      { label: "Espace partenaires", href: "/espace-partenaires" },
      { label: "Bailleurs et investisseurs", href: "/proprietaires" },
      { label: "Laisser un avis Google", href: siteConfig.googleReviewsUrl }
    ]
  }
];

export function Footer() {
  return (
    <footer className="bg-[#1e3a6e] text-slate-200">
      <div className="mx-auto grid max-w-[1400px] grid-cols-2 gap-x-6 gap-y-10 px-6 py-14 md:px-12 md:py-16 lg:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]">
        <div className="col-span-2 space-y-4 lg:col-span-1">
          <BrandLockup inverted size="lg" />
          <p className="max-w-xs text-base leading-relaxed">
            La propreté de vos locaux, à Pontoise, dans le Val-d&apos;Oise et à Paris.
          </p>
          <p className="text-base font-semibold text-white">{siteConfig.email}</p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="mb-2 text-base font-bold text-white">{column.title}</h3>
            <ul className="text-sm">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block py-1.5 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-6 py-8 text-sm text-slate-300 md:px-12">
          <ul className="flex flex-wrap gap-x-6">
            {socialLinks.map((social) => (
              <li key={social.label}>
                <a href={social.href} target="_blank" rel="noreferrer" className="inline-block py-1.5 font-semibold text-white transition-opacity hover:opacity-70">{social.label}</a>
              </li>
            ))}
          </ul>
          <p>
            © {new Date().getFullYear()} PCE Facility Service, nom commercial de {legalInfo.companyName}. Capital {legalInfo.capital}, RCS {legalInfo.rcsCity} {legalInfo.rcsNumber}, SIRET {legalInfo.siret}.
          </p>
          <p className="flex flex-wrap gap-x-6">
            <Link href="/mentions-legales" className="py-1 underline underline-offset-4 hover:text-white">Mentions légales</Link>
            <Link href="/politique-confidentialite" className="py-1 underline underline-offset-4 hover:text-white">Politique de confidentialité</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
