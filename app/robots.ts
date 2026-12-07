import { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      // Robots d'aspiration de contenu et d'entraînement d'IA : refusés (n'affecte pas Google ni Bing)
      {
        userAgent: ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "CCBot", "ClaudeBot", "anthropic-ai", "Google-Extended", "PerplexityBot", "Bytespider", "Amazonbot", "Applebot-Extended", "FacebookBot", "meta-externalagent", "ImagesiftBot", "Omgilibot", "cohere-ai", "Diffbot", "Scrapy", "HTTrack", "WebCopier", "Teleport", "SiteSnagger"],
        disallow: "/"
      }
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`
  };
}
