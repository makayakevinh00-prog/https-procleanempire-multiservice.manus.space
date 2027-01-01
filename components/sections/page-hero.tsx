import "@/components/landing/landing.css";
import { ReactNode } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { SceneHero } from "@/components/landing/scene-hero";
import { siteConfig } from "@/lib/site";

type PageHeroProps = {
  title: string;
  description: string;
  breadcrumbs: Array<{ label: string; href?: string }>;
  actions?: ReactNode;
  /** Sans marge sous l'en-tête, pour les pages en bandes pleine largeur. */
  flush?: boolean;
};

export function PageHero({ title, description, breadcrumbs, actions, flush }: PageHeroProps) {
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: `${siteConfig.url}${item.href}` } : {})
    }))
  };

  return (
    <>
      <SceneHero>
          <Breadcrumbs items={breadcrumbs} dark />
          <h1 className="lp-serif max-w-4xl text-[2.5rem] leading-[1.03] [text-wrap:balance] sm:text-6xl">{title}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-200">{description}</p>
          {actions ? <div className="mt-9 flex flex-wrap gap-3 [&_.btn-primary]:bg-[#1d6fe0] [&_.btn-primary]:shadow-none [&_.btn-primary:hover]:bg-[#1559bd]">{actions}</div> : null}
      </SceneHero>
      {flush ? null : <div aria-hidden className="h-12 md:h-16" />}
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
    </>
  );
}
