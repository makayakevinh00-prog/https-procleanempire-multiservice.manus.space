import Link from "next/link";
import { PageHeader } from "@/components/crm/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PROCESSUS, processusDe, type Bloc } from "@/lib/processus";
import { formatDate } from "@/lib/utils";
import { Download, FileSignature } from "lucide-react";
import { MODELES } from "@/lib/processus/modeles";

export const dynamic = "force-dynamic";

function BlocView({ b }: { b: Bloc }) {
  if (b.type === "texte")
    return (
      <p className="text-[15px] leading-relaxed text-foreground">{b.texte}</p>
    );
  if (b.type === "alerte")
    return (
      <p className="rounded-xl border border-[#f1dfb8] bg-[#f7ecdb] px-4 py-3 text-[14px] text-[#8f5a12]">
        {b.texte}
      </p>
    );
  if (b.type === "liste") {
    return (
      <div>
        {b.titre && (
          <p className="mb-1.5 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
            {b.titre}
          </p>
        )}
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed">
          {b.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      {b.titre && (
        <p className="mb-1.5 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
          {b.titre}
        </p>
      )}
      <table className="w-full min-w-[480px] text-left text-[14px]">
        <thead>
          <tr className="border-b border-border/70 text-muted-foreground">
            {b.colonnes.map((c) => (
              <th key={c} className="px-3 py-2 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.lignes.map((l, i) => (
            <tr key={i} className="border-b border-border/40 align-top">
              {l.map((c, j) => (
                <td
                  key={j}
                  className={`px-3 py-2.5 ${j === 0 ? "font-medium" : ""}`}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ProcessusPage({
  searchParams,
}: {
  searchParams: { p?: string };
}) {
  const { p } = searchParams;
  const courant = processusDe(p ?? "") ?? PROCESSUS[0];

  return (
    <div>
      <PageHeader
        title="Processus"
        subtitle="Comment ProClean Empire fonctionne et se développe, écrit pour qu'une personne qui arrive comprenne l'entreprise et puisse prendre le relais."
      />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <nav className="space-y-2">
          {PROCESSUS.map((x) => (
            <Link
              key={x.slug}
              href={`/processus?p=${x.slug}`}
              className={`block rounded-xl border px-4 py-3 transition ${x.slug === courant.slug ? "border-primary bg-[#eef3fd]" : "border-border/60 bg-card hover:bg-[#f7f9fd]"}`}
            >
              <span className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                {x.titre}
                <Badge tone={x.statut === "ecrit" ? "green" : "gray"}>
                  {x.statut === "ecrit" ? "Écrit" : "À écrire"}
                </Badge>
              </span>
              <span className="mt-1 block text-[13px] text-muted-foreground">
                {x.resume}
              </span>
            </Link>
          ))}
        </nav>
        <div className="space-y-5">
          {courant.statut === "a_ecrire" ? (
            <Card>
              <CardContent className="text-[15px] text-muted-foreground">
                Ce process n&apos;est pas encore écrit. {courant.resume}
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted-foreground">
                  Mis à jour le {formatDate(courant.miseAJour)}
                </p>
                <a
                  href={`/api/processus/${courant.slug}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 text-[14px] font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Download className="h-4 w-4" aria-hidden /> Télécharger le PDF
                </a>
              </div>
              {courant.sections.map((s) => (
                <Card key={s.titre}>
                  <CardHeader>
                    <CardTitle>{s.titre}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {s.blocs.map((b, i) => (
                      <BlocView key={i} b={b} />
                    ))}
                  </CardContent>
                </Card>
              ))}
            </>
          )}
        </div>
      </div>
      <section className="mt-10">
        <h2 className="pce-title text-[24px] text-foreground">
          Modèles de contrats
        </h2>
        <p className="mt-1.5 max-w-3xl text-[15px] text-muted-foreground">
          Les contrats que les clients et les indépendants signent, à lire avant
          de les proposer. Mêmes clauses que les vrais contrats ; les champs à
          compléter apparaissent en bleu.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODELES.map((m) => (
            <a
              key={m.type}
              href={`/api/processus/modeles/${m.type}`}
              className="flex min-h-[44px] flex-col gap-2 rounded-xl border border-border/60 bg-card p-4 transition hover:bg-[#f7f9fd]"
            >
              <FileSignature className="h-5 w-5 text-primary" aria-hidden />
              <span className="text-[15px] font-semibold">{m.titre}</span>
              <span className="text-[13px] text-muted-foreground">
                {m.pour}
              </span>
              <span className="mt-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">
                <Download className="h-4 w-4" aria-hidden /> Voir le PDF
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
