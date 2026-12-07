/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ne pas annoncer la technologie et ne jamais publier le code source lisible (cartes de code)
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  experimental: { serverActions: { bodySizeLimit: "2mb" }, serverComponentsExternalPackages: ["@react-pdf/renderer"] },
  // Application privée : jamais indexée, jamais affichée dans le cadre d'un autre site, connexion toujours chiffrée
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Position et appareil photo servent à l'application des nettoyeurs : autorisés uniquement pour l'application elle-même
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=(), payment=()" }
        ]
      }
    ];
  }
};

export default nextConfig;
