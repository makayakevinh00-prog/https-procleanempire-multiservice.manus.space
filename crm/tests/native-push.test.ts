import { describe, expect, it } from "vitest";
import { APNS_PREFIX, apnsEndpoint, apnsTokenOf, isApnsEndpoint, isApnsToken } from "@/lib/native-push";

const TOKEN = "a1b2c3d4".repeat(8);

describe("abonnement de l'application iPhone", () => {
  it("reconnaît un jeton d'appareil", () => {
    expect(isApnsToken(TOKEN)).toBe(true);
    expect(isApnsToken("court")).toBe(false);
    expect(isApnsToken(TOKEN + "/../x")).toBe(false);
  });
  it("fabrique une adresse acceptée par la table des abonnements (https)", () => {
    const e = apnsEndpoint(TOKEN.toUpperCase());
    expect(e).toBe(APNS_PREFIX + TOKEN);
    expect(e.startsWith("https://")).toBe(true);
    expect(apnsTokenOf(e)).toBe(TOKEN);
  });
  it("distingue l'application du navigateur", () => {
    expect(isApnsEndpoint(apnsEndpoint(TOKEN))).toBe(true);
    expect(isApnsEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isApnsEndpoint(APNS_PREFIX + "pas-un-jeton")).toBe(false);
  });
});
