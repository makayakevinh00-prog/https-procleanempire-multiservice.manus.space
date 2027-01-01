import { ArrowLeftRight, LogOut, Mail, ShieldCheck } from "lucide-react";
import { Row, RowList, sectionLabel } from "@/components/nettoyeur/profile-ui";
import { VIEW_ICONS } from "@/components/partenaire/views";

/** « Plus » sur téléphone : les rubriques qui ne tiennent pas dans la barre du bas, l'aide et la déconnexion. */
export function MoreView({ token, items }: { token: string; items: { key: string; label: string; sub: string }[] }) {
  return (
    <div className="mx-auto max-w-xl">
      {items.length > 0 && <><h2 className={sectionLabel}>Mes rubriques</h2>
        <RowList>{items.map((i) => <Row key={i.key} href={`/partenaire/${token}?v=${i.key}`} icon={VIEW_ICONS[i.key]!} title={i.label} sub={i.sub} />)}</RowList></>}
      <h2 className={sectionLabel}>Mon compte</h2>
      <RowList>
        <Row href="/connexion?choisir=1" icon={ArrowLeftRight} title="Changer d'espace" sub="Nettoyeur, conciergerie, gestion…" />
        <Row href="mailto:contact@procleanempire.com" icon={Mail} title="Nous écrire" sub="Une question, ou supprimer mon accès" />
        <Row href="/confidentialite" icon={ShieldCheck} title="Politique de confidentialité" sub="Quelles données sont traitées, et pourquoi" />
      </RowList>
      <form method="post" action="/connexion/sortir" className="mt-4">
        <input type="hidden" name="t" value={token} />
        <button className="fx-press flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--a-line)] text-[16px] font-extrabold text-[var(--a-bad)]"><LogOut className="h-5 w-5" />Se déconnecter</button>
      </form>
    </div>
  );
}
