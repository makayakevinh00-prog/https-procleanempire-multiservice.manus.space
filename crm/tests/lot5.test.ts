import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@/lib/automation/deps", () => ({ automationClient: () => ({ rpc }), automationSecret: () => "s" }));
vi.mock("@/lib/inbound-auth", () => ({ verifyInbound: () => ({ ok: true }) }));

import { POST } from "@/app/api/inbound/email/route";
import { replyHeaders } from "@/lib/mail-thread";
import { sendCallList } from "@/lib/call-list";
import { bucketOf, dayList, nextWorkday } from "@/lib/prospection";

const post = (body: unknown) => POST(new Request("http://x/api/inbound/email", { method: "POST", body: JSON.stringify(body) }));
const msg = (i = 1) => ({ message_id: `<${i}@x.fr>`, from_email: "a@b.fr", subject: "Bonjour", body: "…" });

describe("réception d'un e-mail", () => {
  beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ data: { id: "1" }, error: null }); });
  it("répond 200 quand tout est enregistré", async () => {
    expect((await post(msg())).status).toBe(200);
  });
  it("signale l'échec pour que l'expéditeur renvoie", async () => {
    rpc.mockResolvedValueOnce({ data: { id: "1" }, error: null }).mockResolvedValueOnce({ data: null, error: { message: "connexion perdue" } });
    const r = await post({ messages: [msg(1), msg(2)] });
    expect(r.status).toBe(502);
    expect((await r.json()).ok).toBe(false);
  });
  it("un message invalide n'appelle pas un renvoi sans fin", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "MESSAGE_INVALIDE" } });
    expect((await post(msg())).status).toBe(422);
  });
  it("au-delà de 50 messages, refuse l'envoi au lieu d'en perdre", async () => {
    const r = await post({ messages: Array.from({ length: 51 }, (_, i) => msg(i)) });
    expect(r.status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("réponse dans le fil du client", () => {
  it("reprend l'identifiant du message reçu", () => {
    expect(replyHeaders("<abc@mail.fr>")).toEqual({ "In-Reply-To": "<abc@mail.fr>", References: "<abc@mail.fr>" });
    expect(replyHeaders("abc@mail.fr")).toEqual({ "In-Reply-To": "<abc@mail.fr>", References: "<abc@mail.fr>" });
  });
  it("n'invente rien avec un identifiant inutilisable", () => {
    for (const bad of ["18c2f9a", "", null, "<a@b>\r\nBcc: x@y.fr", "a b@c"]) expect(replyHeaders(bad)).toBeUndefined();
  });
});

const row = (o: any = {}) => ({ id: "p", name: "P", phone: "06", city: null, last_call_outcome: "rdv_pris", call_count: 1, next_call_at: null, appointment_at: "2026-11-27T09:00:00Z", last_call_at: "2026-11-20T09:00:00Z", next_call_note: null, ...o });
const now = new Date("2026-12-01T10:00:00Z");

describe("prospection", () => {
  it("un rendez-vous passé sans suite revient dans les retards et la liste du jour", () => {
    expect(bucketOf(row(), now)).toBe("retard");
    expect(dayList([row()], now).map((r) => r.id)).toEqual(["p"]);
  });
  it("un appel noté après le rendez-vous le retire", () => {
    expect(bucketOf(row({ last_call_at: "2026-11-28T09:00:00Z" }), now)).toBe("autre");
  });
  it("un rappel programmé l'emporte sur l'ancien rendez-vous", () => {
    expect(bucketOf(row({ next_call_at: "2026-12-09T09:00:00Z" }), now)).toBe("avenir");
  });
  it("les rappels sautent les jours fériés", () => {
    expect(nextWorkday("2026-12-24")).toBe("2026-12-28");
    expect(nextWorkday("2026-12-31")).toBe("2027-01-04");
  });
  it("la liste du lendemain n'est annoncée envoyée que si l'e-mail est parti", async () => {
    const at = new Date("2026-12-01T08:00:00Z");
    expect(await sendCallList([row()], at, async () => ({ sent: true }))).toMatchObject({ envoyes: 1 });
    expect(await sendCallList([row()], at, async () => ({ sent: false, reason: "refusé" }))).toMatchObject({ error: "refusé" });
    expect(await sendCallList([], at, async () => ({ sent: true }))).toMatchObject({ envoyes: 0 });
  });
});
