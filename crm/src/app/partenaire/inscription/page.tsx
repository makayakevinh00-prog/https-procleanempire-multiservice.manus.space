import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { partnerSignupAction } from "@/app/actions/nettoyeur";
import { PlanChoice } from "@/components/partenaire/formule";
import { FIELD_CSS } from "@/components/agent/theme";
import { agentPrefs } from "@/lib/agent";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Créer mon espace conciergerie ou propriétaire — ProClean Empire", description: "Conciergeries et propriétaires : suivez vos ménages en direct, gérez vos nettoyeurs et vos calendriers.", robots: { index: true, follow: true } };

const input = "h-12 w-full rounded-xl border border-[var(--a-line)] bg-[var(--a-bg)] px-3 text-base";

/** Inscription publique : une conciergerie (espace complet, marque blanche) ou un propriétaire (espace simple, ses propres logements). */
export default function PartnerSignup({ searchParams }: { searchParams: { ok?: string; error?: string; type?: string } }) {
  const kind = searchParams.type === "proprietaire" ? "proprietaire" : "conciergerie";
  const welcome = searchParams.ok === "cree" ? cookies().get("partner_welcome")?.value ?? null : null;
  const tab = (k: string, label: string) => <Link href={`/partenaire/inscription?type=${k}`} aria-current={kind === k ? "page" : undefined} className={`flex-1 rounded-full px-3 py-2 text-center text-[14px] font-extrabold ${kind === k ? "bg-[var(--a-pri)] text-white" : "bg-[var(--a-card)] text-[var(--a-mute)]"}`}>{label}</Link>;
  return (
    <div className="agent-app min-h-screen bg-[var(--a-bg)] text-[var(--a-ink)]" data-theme={agentPrefs().theme} lang="fr">
      <style dangerouslySetInnerHTML={{ __html: FIELD_CSS }} />
      <main className="mx-auto max-w-md px-4 py-8">
        <Image src="/logo.png" alt="ProClean Empire" width={187} height={344} className="mb-3 h-16 w-auto" priority />
        <h1 className="text-[30px] font-extrabold leading-tight tracking-tight">Créer mon espace</h1>
        <p className="mt-1 text-[15px] text-[var(--a-mute)]">Vos ménages se créent à chaque départ, un nettoyeur contrôlé les fait, vous suivez tout en direct.</p>
        <div className="mt-4 flex gap-2">{tab("conciergerie", "Conciergerie")}{tab("proprietaire", "Propriétaire")}</div>
        <p className="mt-3 text-[13px] text-[var(--a-mute)]">{kind === "conciergerie" ? "Espace complet : votre logo et vos couleurs, vos logements, vos nettoyeurs en direct, vos calendriers Airbnb / Abritel / Booking." : "Espace simple pour vos propres logements : ménages, suivi en direct, calendriers et dates bloquées."}</p>
        {searchParams.ok === "cree" && (
          <div role="status" className="mt-4 space-y-3 rounded-2xl bg-[var(--a-okbg)] p-4 text-[15px] font-semibold text-[var(--a-ok)]">
            <p>Votre espace est créé. Votre lien personnel vous a aussi été envoyé par e-mail. Plus tard, connectez-vous avec un code reçu par e-mail.</p>
            {welcome && <a href={welcome} className="flex h-14 items-center justify-center rounded-2xl bg-[var(--a-pri)] text-lg font-extrabold text-white">Ouvrir mon espace</a>}
          </div>
        )}
        {searchParams.error && <div role="alert" className="mt-4 rounded-2xl bg-[var(--a-badbg)] p-3 text-sm font-semibold text-[var(--a-bad)]">{searchParams.error}</div>}
        {!welcome && searchParams.ok !== "1" && (
          <form action={partnerSignupAction} className="mt-5 space-y-4 rounded-3xl bg-[var(--a-card)] p-4">
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            <input type="hidden" name="kind" value={kind} />
            <label className="block"><span className="mb-1 block text-[14px] font-bold">{kind === "conciergerie" ? "Nom de la conciergerie *" : "Votre nom *"}</span><input name="name" required minLength={2} className={input} autoComplete="organization" /></label>
            {kind === "conciergerie" && <label className="block"><span className="mb-1 block text-[14px] font-bold">SIRET *</span><input name="siret" required inputMode="numeric" className={input} placeholder="14 chiffres" /><span className="text-xs text-[var(--a-mute)]">Contrôlé automatiquement dans l&apos;annuaire officiel des entreprises.</span></label>}
            {kind === "conciergerie" && <label className="block"><span className="mb-1 block text-[14px] font-bold">Votre nom (responsable)</span><input name="contact" className={input} autoComplete="name" /></label>}
            <label className="block"><span className="mb-1 block text-[14px] font-bold">E-mail *</span><input name="email" type="email" required className={input} autoComplete="email" /></label>
            <label className="block"><span className="mb-1 block text-[14px] font-bold">Téléphone</span><input name="phone" inputMode="tel" className={input} autoComplete="tel" /></label>
            <div className="grid grid-cols-[110px_1fr] gap-3">
              <label className="block"><span className="mb-1 block text-[14px] font-bold">Code postal *</span><input name="postal_code" required inputMode="numeric" pattern="\d{5}" maxLength={5} className={input} autoComplete="postal-code" /></label>
              <label className="block"><span className="mb-1 block text-[14px] font-bold">Ville</span><input name="city" className={input} autoComplete="address-level2" /></label>
            </div>
            <PlanChoice essai />
            <button className="h-14 w-full rounded-2xl bg-[var(--a-pri)] text-lg font-extrabold text-white">Créer mon espace</button>
            <p className="text-center text-xs text-[var(--a-mute)]">En créant votre espace, vous acceptez nos <a href="/cgu" className="underline underline-offset-2">conditions d&apos;utilisation</a> et notre <a href="/confidentialite" className="underline underline-offset-2">politique de confidentialité</a>.</p>
          </form>
        )}
        <p className="mt-6 text-center text-[15px]"><Link href="/connexion" className="font-extrabold text-[var(--a-pri)]">Déjà un compte ? Me connecter</Link></p>
      </main>
    </div>
  );
}
