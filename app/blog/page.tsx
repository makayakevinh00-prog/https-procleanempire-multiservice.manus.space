import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { blogPageContent, blogPosts } from "@/lib/content/phase3";

export const metadata = buildMetadata({
  title: "Blog : conseils nettoyage, ménage Airbnb et entretien des locaux",
  description:
    "Blog PCE Facility Service : conseils pratiques pour le nettoyage de bureaux, de commerces et de locations courte durée.",
  path: "/blog"
});

export default function BlogPage() {
  return (
    <>
      <PageHero
        flush
        title="Nos conseils"
        description={blogPageContent.description}
        breadcrumbs={[
          { label: "Accueil", href: "/" },
          { label: "Blog" }
        ]}
        actions={
          <Link href="/devis" className="btn-primary">
            Demander un devis
          </Link>
        }
      />
      <section className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24" aria-label="Articles">
        <ul className="border-b border-[#1e3a6e]/15">
          {blogPosts.map((post) => (
            <li key={post.id} className="border-t border-[#1e3a6e]/15">
              <Link href={post.href} className="group grid gap-3 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
                <div>
                  <h2 className="text-2xl font-bold leading-snug tracking-tight transition-colors group-hover:text-[#1d6fe0]">{post.title}</h2>
                  <p className="mt-2 text-base text-[#667085]">{post.date}</p>
                </div>
                <p className="text-lg leading-relaxed text-[#475467]">{post.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
