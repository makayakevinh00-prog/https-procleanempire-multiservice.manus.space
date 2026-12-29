import { dayList, type ProspectRow } from "@/lib/prospection";

export type CallRow = ProspectRow & { name: string; phone: string | null; city: string | null; next_call_note: string | null };
type Send = (mail: { subject: string; text: string }) => Promise<{ sent: boolean; reason?: string }>;

/** E-mail « qui appeler demain ». N'annonce « envoyé » que si l'e-mail est vraiment parti. */
export async function sendCallList(rows: CallRow[], at: Date, send: Send): Promise<{ envoyes: number; subject?: string } | { error: string; subject: string }> {
  const list = dayList(rows, at);
  if (!list.length) return { envoyes: 0 };
  const subject = `${list.length} appel(s) de prospection pour demain`;
  const lines = list.map((c) => `• ${c.name}${c.city ? ` (${c.city})` : ""} — ${c.phone}${c.next_call_note ? ` — ${c.next_call_note}` : ""}`);
  const res = await send({ subject, text: `${lines.join("\n")}\n\nNoter les appels : https://proclean-crm.vercel.app/prospection` });
  return res.sent ? { envoyes: list.length, subject } : { error: res.reason ?? "envoi refusé", subject };
}
