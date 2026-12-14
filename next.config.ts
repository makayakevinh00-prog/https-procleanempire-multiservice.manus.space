import type { NextConfig } from "next";
import { STANDALONE_PAGES } from "./lib/standalone-pages";

const nextConfig: NextConfig = {
  // Ne pas annoncer la technologie et ne jamais publier le code source lisible (cartes de code)
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Une seule page par prestation (audit P0-6) : /services/<slug> renvoie vers la page principale /<slug>.
  async redirects() {
    return [
      ...[...STANDALONE_PAGES].map((slug) => ({
        source: `/services/${slug}`,
        destination: `/${slug}`,
        permanent: true
      })),
      // Anciennes adresses encore connues de Google (signalées introuvables dans la Search Console).
      ...Object.entries({ "/avis": "/realisations", "/reservation": "/contact", "/abonnement": "/devis", "/professionnels": "/nettoyage-bureaux", "/conditions-generales": "/mentions-legales", "/service/auto": "/nettoyage-automobile" }).map(([source, destination]) => ({ source, destination, permanent: true })),
      // L'article sur le ménage Airbnb parle désormais de Paris : l'ancienne adresse y renvoie.
      {
        source: "/blog/menage-airbnb-val-doise-entre-deux-voyageurs",
        destination: "/blog/menage-airbnb-paris-entre-deux-voyageurs",
        permanent: true
      }
    ];
  },
  images: {
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ytimg.com"
      }
    ]
  }
};

export default nextConfig;
