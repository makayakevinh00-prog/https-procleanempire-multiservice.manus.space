import "@/components/landing/landing.css";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { services } from "@/lib/data";
import { siteConfig } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { ProcessSteps } from "@/components/sections/process-steps";
import { CtaBand } from "@/components/sections/cta-band";
import { H2 } from "@/components/landing/ui";
import { photoFor, photoSetFor } from "@/components/landing/photos";

/** Page d'une prestation : ce que nous faisons, pour qui, et comment démarrer. */
export function ServiceLanding({ slug, path }: { slug: string; path: string }) {
  const service = services.find((item) => item.slug === slug);

  if (!service) {
    notFound();
  }

  const photos = photoSetFor(slug, photoFor(path).src);

  return (
    <div className="bg-white text-ink">
      <PageHero
        flush
        title={service.title}
        description={service.shortDescription}
        breadcrumbs={[{ label: "Accueil", href: "/" }, { label: "Nos services", href: "/services" }, { label: service.title }]}
        actions={
          <>
            <Link href="/contact#devis" className="btn-primary">Demander un devis</Link>
            <a href={siteConfig.bookingUrl} className="btn-secondary">Prendre rendez-vous</a>
          </>
        }
      />
      <section className="mx-auto grid max-w-[1400px] gap-10 px-6 py-16 md:px-12 md:py-24 lg:grid-cols-2 lg:gap-16" aria-labelledby="prestation">
        <div>
          <h2 id="prestation" className={H2}>
            Ce que nous <em>faisons.</em>
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#475467]">{service.detailedDescription}</p>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#475467]">
            <strong className="font-semibold text-ink">Pour :</strong> {service.sectors.join(", ").toLowerCase()}.
          </p>
        </div>
        <ul className="border-b border-[#1e3a6e]/15">
          {service.benefits.map((benefit) => (
            <li key={benefit} className="border-t border-[#1e3a6e]/15 py-6 text-xl font-semibold tracking-tight">{benefit}</li>
          ))}
        </ul>
        <ul className="grid grid-cols-3 gap-3 sm:gap-6 lg:col-span-2">
          {photos.map((photo) => (
            <li key={photo.src} className="relative aspect-[3/4] overflow-hidden rounded-[20px] bg-[#dbe6fc] sm:aspect-[4/3] sm:rounded-[28px]">
              <Image src={photo.src} alt={photo.alt} fill sizes="33vw" className="object-cover" style={{ objectPosition: photo.position }} />
            </li>
          ))}
        </ul>
      </section>
      <ProcessSteps />
      <CtaBand />
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            name: service.title,
            description: service.shortDescription,
            areaServed: "Île-de-France",
            url: `${siteConfig.url}${path}`
          })
        }}
      />
    </div>
  );
}
