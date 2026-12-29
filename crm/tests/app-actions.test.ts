import { readFileSync } from "node:fs";
import { redirect } from "next/navigation";
import { describe, expect, it } from "vitest";
import { APP_ACTIONS, isAppAction, readArgs, redirectUrl } from "@/lib/app-actions";

describe("porte d'entrée de l'application iPhone", () => {
  it("n'accepte que les actions du nettoyeur, et toutes existent sur le site", () => {
    const src = readFileSync("src/app/actions/nettoyeur.ts", "utf8");
    for (const a of APP_ACTIONS) expect(src, a).toContain(`export async function ${a}(`);
    for (const a of ["partnerSignupAction", "courierRunAction", "constructor", "__proto__", "", null, 3]) expect(isAppAction(a)).toBe(false);
  });
  it("toute action utilisée par les écrans du nettoyeur est autorisée", () => {
    const files = ["src/components/nettoyeur/mission-flow.tsx", "src/components/nettoyeur/live.tsx", "src/app/nettoyeur/[token]/missions/page.tsx", "src/app/nettoyeur/[token]/gains/page.tsx", "src/app/nettoyeur/[token]/profil/page.tsx", "src/app/nettoyeur/[token]/menage/[job]/page.tsx", "src/app/connexion/page.tsx"];
    for (const f of files) for (const a of readFileSync(f, "utf8").match(/\b(cleaner|login|logout|startIdentity)\w*Action\b/g) ?? []) expect(isAppAction(a), `${f} : ${a}`).toBe(true);
  });
  it("reconstruit un formulaire et refuse le reste", () => {
    const a = readArgs(["t", { __fd: [["ville", "Cergy"], ["note", null]] }])!;
    expect((a[1] as FormData).get("ville")).toBe("Cergy");
    expect((a[1] as FormData).get("note")).toBe("");
    expect(readArgs("x")).toBeNull();
  });
  it("lit l'adresse d'une redirection du site, même avec des points-virgules", () => {
    try { redirect("/nettoyeur/x/missions?ok=a;b"); } catch (e) { expect(redirectUrl(e)).toBe("/nettoyeur/x/missions?ok=a;b"); }
    expect(redirectUrl(new Error("panne"))).toBeNull();
  });
});
