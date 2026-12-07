import { ForgetLocal } from "@/components/nettoyeur/live";

/** Message plein écran quand un lien est invalide, expiré ou désactivé. */
export function Gate({ text, back }: { text: string; back?: { href: string; label: string } }) {
  // Lien périmé : on l'oublie sur cet appareil (sinon l'ouverture de l'application y ramène sans cesse) et « Me connecter » ouvre
  // la saisie de l'adresse e-mail au lieu de renvoyer vers l'espace mémorisé, qui est justement celui qui ne marche plus.
  const login = back?.href === "/connexion";
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-3 text-center">
      {login && <ForgetLocal />}
      <h1 className="text-2xl font-extrabold">Accès impossible</h1>
      <p className="max-w-xs text-[var(--a-mute)]">{text}</p>
      {back && <a href={login ? "/connexion?autre=1" : back.href} className="mt-2 rounded-2xl bg-[var(--a-pri)] px-6 py-3 font-extrabold text-white">{back.label}</a>}
    </main>
  );
}
