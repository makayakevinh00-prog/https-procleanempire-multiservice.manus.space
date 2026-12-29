import Link from "next/link";
import { buildMetadata } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { blogPageContent, blogPosts } from "@/lib/content/phase3";

export const metadata = buildMetadata({
  title: "Blog : conseils nettoyage, ménage Airbnb et entretien des locaux",
  description:
    "Blog PCE Facility Service : actualités et expertise sur les prestations de propreté pour entreprises.",
  path: "/blog"
});

export default function BlogPage() {
  return (
    <>
      <PageHero
        title={blogPageContent.title}
        description={blogPageContent.description}
        breadcrumbs={[
          { label: "Accueil", href: "/" },
          { label: "Blog" }
        ]}
        actions={
          <Link href="/devis" className="btn-primary">
            Recevoir une estimation
          </Link>
        }
      />
      <section className="section pt-0">
        <div className="card p-6 md:p-8">
          <h2 className="text-xl lp-serif text-[#101828]">Nos thèmes</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {blogPageContent.categories.map((category) => (
              <span
                key={category}
                className="rounded-full border border-[#c9d8f5] bg-[#f7f9fd] px-3 py-1 text-xs font-semibold text-[#475467]"
              >
                {category}
              </span>
            ))}
          </div>
          {blogPosts.length > 0 ? (
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {blogPosts.map((post) => (
                <article key={post.id} className="rounded-[24px] border border-[#dbe6fc] bg-[#f7f9fd] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#1d6fe0]">
                    {post.category}
                  </p>
                  <h3 className="mt-2 text-base font-semibold text-[#101828]">
                    {post.href ? (
                      <Link href={post.href} className="hover:underline">
                        {post.title}
                      </Link>
                    ) : (
                      post.title
                    )}
                  </h3>
                  <p className="mt-2 text-sm text-[#475467]">{post.excerpt}</p>
                  <p className="mt-3 text-xs text-slate-500">{post.date}</p>
                  {post.href ? (
                    <Link href={post.href} className="mt-3 inline-block text-sm font-semibold text-[#1d6fe0] hover:underline">
                      Lire l&apos;article
                    </Link>
                  ) : null}
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-5 text-sm leading-relaxed text-[#475467]">{blogPageContent.placeholder}</p>
          )}
        </div>
      </section>
    </>
  );
}
