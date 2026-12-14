import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { automationClient, automationSecret } from "@/lib/automation/deps";
import { codeValid, emailOk, makeLimiter, normalizeEmail } from "@/lib/native-login";

export const runtime = "nodejs";

const byEmail = makeLimiter(8, 10 * 60 * 1000);
const byIp = makeLimiter(30, 10 * 60 * 1000);
const BAD = { error: "Code incorrect ou expiré. Redemandez un code." };

/**
 * Application mobile : le code reçu par e-mail est bon, l'application reçoit son lien personnel (la clé de ses appels).
 * Comme pour « J'ai perdu mon lien », un nouveau lien est créé et l'ancien cesse de fonctionner (au plus un toutes les 5 minutes).
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { email?: string; code?: string } | null;
  const email = normalizeEmail(b?.email);
  if (!emailOk(email)) return NextResponse.json({ error: "Adresse e-mail non valide." }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "inconnue";
  if (!byEmail(email) || !byIp(ip)) return NextResponse.json({ error: "Trop d'essais. Patientez quelques minutes puis redemandez un code." }, { status: 429 });

  const secret = automationSecret();
  if (!codeValid(secret, email, b?.code)) return NextResponse.json(BAD, { status: 401 });

  const token = randomBytes(32).toString("hex");
  const { data, error } = await automationClient().rpc("automation_cleaner_new_link", {
    p_secret: secret,
    p_email: email,
    p_token_hash: createHash("sha256").update(token).digest("hex")
  });
  if (error) {
    console.error("[connexion nettoyeur] nouveau lien impossible :", error.message);
    return NextResponse.json({ error: "Service momentanément indisponible. Réessayez dans un instant." }, { status: 503 });
  }
  if (data === "trop_tot") return NextResponse.json({ error: "Une connexion vient d'avoir lieu sur ce compte. Réessayez dans 5 minutes." }, { status: 429 });
  if (typeof data !== "string") return NextResponse.json(BAD, { status: 401 });
  return NextResponse.json({ ok: true, token });
}
