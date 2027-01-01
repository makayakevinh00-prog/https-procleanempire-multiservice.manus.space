import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lien de paiement d'une facture : l'identifiant de la facture suivi d'une signature. Rien n'est stocké ;
 * sans le secret du serveur, un lien ne peut être ni deviné ni modifié. Changer AUTOMATION_SECRET annule les liens déjà envoyés.
 */
const sign = (id: Buffer, secret: string) => createHmac("sha256", secret).update("paiement-facture:").update(id).digest().subarray(0, 16);

export function payToken(invoiceId: string, secret: string): string {
  const id = Buffer.from(invoiceId.replace(/-/g, ""), "hex");
  if (id.length !== 16) throw new Error("Identifiant de facture invalide");
  return Buffer.concat([id, sign(id, secret)]).toString("base64url");
}

export function readPayToken(token: string, secret: string): string | null {
  if (!secret || !/^[\w-]{43}$/.test(token)) return null;
  const b = Buffer.from(token, "base64url");
  if (b.length !== 32 || !timingSafeEqual(b.subarray(16), sign(b.subarray(0, 16), secret))) return null;
  return b.subarray(0, 16).toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** Adresse du site : la production, sauf dans une préversion, qui doit renvoyer vers elle-même. */
export const siteUrl = () =>
  `https://${(process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL : null) ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "proclean-crm.vercel.app"}`;

/** Stripe n'accepte pas moins de 0,50 €. */
export const MIN_ONLINE_EUR = 0.5;

/** Lien à donner au client, ou rien si le paiement en ligne n'est pas possible pour cette facture. */
export function invoicePayUrl(a: {
  id: string; status: string; remaining: number; reserved: boolean; enabled: boolean;
  stripe?: boolean; secret?: string;
}): string | null {
  const stripe = a.stripe ?? !!process.env.STRIPE_SECRET_KEY;
  const secret = "secret" in a ? a.secret : process.env.AUTOMATION_SECRET;
  if (!a.enabled || !stripe || !secret || a.reserved || !["envoye", "en_retard"].includes(a.status) || a.remaining < MIN_ONLINE_EUR) return null;
  return `${siteUrl()}/payer/${payToken(a.id, secret)}`;
}
