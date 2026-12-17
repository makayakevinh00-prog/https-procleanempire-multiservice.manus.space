import { PageHeader } from "@/components/crm/page-header";
import { Badge } from "@/components/ui/badge";
import { DOCUMENTS_COMMERCIAUX, MIS_A_JOUR } from "@/lib/documents-commerciaux";
import { formatDate } from "@/lib/utils";
import { ExternalLink, FileText } from "lucide-react";

export const metadata = { title: "Documents" };

/** Plaquettes et diaporamas à montrer ou à envoyer aux prospects. */
export default function DocumentsPage() {
  const groupes = Array.from(new Set(DOCUMENTS_COMMERCIAUX.map((d) => d.cible)));
  return (
    <div>
      <PageHeader
        title="Documents"
        subtitle="Les plaquettes et diaporamas à montrer en rendez-vous ou à joindre à un mail. Chaque lien ouvre la version à jour."
      />
      <p className="mb-6 text-[13px] text-muted-foreground">
        Mis à jour le {formatDate(MIS_A_JOUR)}
      </p>
      <div className="space-y-8">
        {groupes.map((g) => (
          <section key={g}>
            <h2 className="pce-title text-[24px] text-foreground">{g}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {DOCUMENTS_COMMERCIAUX.filter((d) => d.cible === g).map((d) => (
                <a
                  key={d.url}
                  href={d.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] flex-col gap-2 rounded-xl border border-border/60 bg-card p-4 transition hover:bg-[#f7f9fd]"
                >
                  <span className="flex items-center justify-between gap-2">
                    <FileText className="h-5 w-5 text-primary" aria-hidden />
                    <Badge tone="gray">{d.format}</Badge>
                  </span>
                  <span className="text-[16px] font-semibold">{d.titre}</span>
                  <span className="text-[14px] text-muted-foreground">
                    {d.description}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">
                    <ExternalLink className="h-4 w-4" aria-hidden /> Ouvrir
                  </span>
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
