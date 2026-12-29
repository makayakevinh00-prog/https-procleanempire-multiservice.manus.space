import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Porte } from "@/components/crm/porte";

export default function LoginPage({ searchParams }: { searchParams: { error?: string; next?: string } }) {
  async function signIn(fd: FormData) {
    "use server";
    const { error } = await createClient().auth.signInWithPassword({
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? "")
    });
    const next = String(fd.get("next") ?? "");
    const safe = next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/";   // retour interne seulement
    if (error) redirect("/login?error=" + encodeURIComponent("Identifiants invalides.") + (safe !== "/" ? "&next=" + encodeURIComponent(safe) : ""));
    redirect(safe);
  }
  return (
    <Porte className="bg-background text-foreground">
      <main className="w-full max-w-md space-y-5 px-4 py-8 lg:py-12">
          <div>
            <h1 className="text-[32px] leading-tight">Espace de gestion</h1>
            <p className="mt-1 text-[16px] text-muted-foreground">Votre e-mail et votre mot de passe.</p>
          </div>
          {searchParams.error && <p role="alert" className="rounded-md bg-red-50 p-2 text-sm text-red-900">{searchParams.error}</p>}
          <form action={signIn} className="space-y-4">
            <input type="hidden" name="next" value={searchParams.next ?? ""} />
            <Field label="E-mail"><Input className="h-12 rounded-xl text-base" name="email" type="email" required autoComplete="username" /></Field>
            <Field label="Mot de passe"><Input className="h-12 rounded-xl text-base" name="password" type="password" required autoComplete="current-password" /></Field>
            <Button className="h-12 w-full rounded-xl text-base">Se connecter</Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">Nettoyeur, agent, livreur ou conciergerie ? <a href="/connexion?autre=1" className="font-medium text-primary underline">Connexion par code</a></p>
      </main>
    </Porte>
  );
}
