import type { Metadata } from "next";
import "./globals.css";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Header, HeaderSpacer } from "@/components/layout/header";
import { BookingButton } from "@/components/layout/booking-button";
import { CallbackPopup } from "@/components/layout/callback-popup";
import { SourceTracker } from "@/components/layout/source-tracker";
import { Footer } from "@/components/layout/footer";
import { siteConfig } from "@/lib/site";
import { defaultLocale, getDictionary, ogLocale } from "@/lib/i18n";

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
// Statistiques de visites Vercel (gratuites) : actives seulement si NEXT_PUBLIC_VERCEL_ANALYTICS=1
// ET « Web Analytics » activé dans le projet Vercel (sinon le script n'existe pas).
const vercelAnalyticsEnabled = process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "Entreprise de nettoyage à Cergy-Pontoise (95) et Paris | PCE Facility Service",
  description:
    "PCE Facility Service, entreprise de nettoyage à Pontoise : nettoyage de bureaux, commerces et remise en état dans le Val-d'Oise et à Paris, ménage Airbnb à Paris. Devis sous 24h.",
  metadataBase: new URL(siteConfig.url),
  openGraph: {
    siteName: siteConfig.name,
    locale: ogLocale[defaultLocale],
    type: "website",
    images: [{ url: "/media/photos/proclean-og.jpg", width: 1200, height: 628, alt: "PCE Facility Service" }]
  },
  // Google Search Console : code de validation (méthode « balise HTML ») à mettre dans Vercel,
  // variable NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION (aucun secret). Sans variable : rien n'est ajouté.
  ...(googleSiteVerification ? { verification: { google: googleSiteVerification } } : {})
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "ProfessionalService"],
    "@id": `${siteConfig.url}/#entreprise`,
    name: siteConfig.name,
    legalName: siteConfig.legalName,
    alternateName: [siteConfig.shortName, siteConfig.legalName],
    url: siteConfig.url,
    logo: `${siteConfig.url}/media/logo/proclean-empire-logo.png`,
    image: `${siteConfig.url}/media/photos/proclean-og.jpg`,
    openingHours: "Mo-Su 08:00-18:00",
    sameAs: siteConfig.sameAs,
    makesOffer: [
      "Ménage Airbnb",
      "Nettoyage de bureaux et commerces",
      "Conciergerie d'entreprise",
      "Remise en état"
    ].map((name) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
    areaServed: [
      { "@type": "AdministrativeArea", name: "Paris (75)" },
      { "@type": "AdministrativeArea", name: "Val-d'Oise (95)" },
      ...["Pontoise", "Cergy", "Osny", "Saint-Ouen-l'Aumône", "Éragny", "Vauréal", "Jouy-le-Moutier", "Paris 16e", "Paris 8e", "Paris 7e", "Paris 6e", "Paris 17e", "Seine-Saint-Denis", "Saint-Ouen-sur-Seine"].map((name) => ({ "@type": "City", name }))
    ],
    telephone: siteConfig.phoneHref.replace("tel:", ""),
    email: siteConfig.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: "3 rue Stéphane Charbonnier",
      postalCode: "95300",
      addressLocality: siteConfig.city,
      addressRegion: siteConfig.region,
      addressCountry: "FR"
    },
    // Avis Google réels (relevé du 19/10/2026, cf. siteConfig.googleRating) : rich snippet étoiles dans les résultats Google.
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: siteConfig.googleRating.value.replace(",", "."),
      reviewCount: siteConfig.googleRating.count,
      bestRating: "5"
    }
  };

  return (
    <html lang={defaultLocale} className={inter.variable}>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow"
        >
          {getDictionary(defaultLocale).nav.skipToContent}
        </a>
        <Header />
        <HeaderSpacer />
        <main id="main-content">{children}</main>
        <Footer />
        <BookingButton />
        <CallbackPopup />
        <SourceTracker />
        {vercelAnalyticsEnabled ? <Analytics /> : null}
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
      </body>
    </html>
  );
}
