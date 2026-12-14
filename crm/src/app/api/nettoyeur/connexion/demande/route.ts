import { NextResponse } from "next/server";
import { automationSecret } from "@/lib/automation/deps";
import { mailConfigured, sendMail } from "@/lib/mail";
import { createAdmin } from "@/lib/supabase/server";
import { currentCode, emailOk, makeLimiter, normalizeEmail, prettyCode } from "@/lib/native-login";

export const runtime = "nodejs";

const allowed = makeLimiter(3, 10 * 60 * 1000);
const OK = { ok: true, message: "Si cette adresse correspond à un compte, un code vient d'être envoyé." };

/**
 * Application mobile : « je tape mon adresse e-mail ». Un code de connexion part à l'adresse du compte.
 * La réponse est la même que le compte existe ou non (on ne révèle pas qui a un compte).
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { email?: string } | null;
  const email = normalizeEmail(b?.email);
  if (!emailOk(email)) return NextResponse.json({ error: "Adresse e-mail non valide." }, { status: 400 });
  if (!mailConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails est momentanément indisponible. Réessayez plus tard." }, { status: 503 });
  if (!allowed(email)) return NextResponse.json({ error: "Trop de demandes. Patientez quelques minutes avant de demander un nouveau code." }, { status: 429 });

  let name: string | null = null;
  try {
    const { data } = await createAdmin().from("cleaners").select("full_name").ilike("email", email.replace(/[\\%_]/g, "\\$&")).eq("status", "actif").maybeSingle();
    name = (data as { full_name?: string } | null)?.full_name ?? null;
  } catch (e) {
    console.error("[connexion nettoyeur] recherche du compte impossible :", (e as Error).message);
    return NextResponse.json({ error: "Service momentanément indisponible. Réessayez dans un instant." }, { status: 503 });
  }
  if (!name) return NextResponse.json(OK);

  const code = prettyCode(currentCode(automationSecret(), email));
  const first = name.split(" ")[0];
  const link = `proclean://connexion?e=${encodeURIComponent(email)}&c=${code.replace("-", "")}`;
  const sent = await sendMail({
    to: email,
    subject: "Votre code de connexion ProClean Nettoyeur",
    text: `Bonjour ${first},\n\nVotre code de connexion : ${code}\n\nSaisissez-le dans l'application ProClean Nettoyeur. Il est valable 10 minutes.\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n\nProClean Empire`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0B1B3A">
<p>Bonjour ${first.replace(/[<>&]/g, "")},</p>
<p>Votre code de connexion à l'application <b>ProClean Nettoyeur</b> :</p>
<p style="font-size:30px;font-weight:800;letter-spacing:4px;margin:16px 0">${code}</p>
<p><a href="${link}" style="display:inline-block;background:#1B6EF3;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">Ouvrir l'application</a></p>
<p style="color:#5B6B86">Ce code est valable 10 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>
<p>ProClean Empire</p></div>`
  });
  if (!sent.sent) {
    console.error("[connexion nettoyeur] e-mail non envoyé :", sent.reason);
    return NextResponse.json({ error: "Le code n'a pas pu être envoyé. Réessayez dans un instant." }, { status: 503 });
  }
  return NextResponse.json(OK);
}
