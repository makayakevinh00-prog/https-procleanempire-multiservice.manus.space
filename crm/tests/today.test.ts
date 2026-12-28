import { describe, expect, it } from "vitest";
import { addDays, dayLabel, hourLabel, lateDays, telHref } from "@/lib/domain/today";
import { ROLES, pathAllowed, sanitizePerms } from "@/lib/team";

describe("bloc Aujourd'hui", () => {
  it("nomme les jours", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayLabel("2026-12-28", "2026-12-28")).toBe("Aujourd'hui");
    expect(dayLabel("2026-12-29", "2026-12-28")).toBe("Demain");
    expect(dayLabel("2026-12-30", "2026-12-28")).toBe("Mercredi 30 décembre");
  });
  it("écrit l'heure, le retard et le numéro", () => {
    expect(hourLabel("07:00:00")).toBe("07 h");
    expect(hourLabel("20:30:00")).toBe("20 h 30");
    expect(lateDays("2026-12-19", "2026-12-28")).toBe(9);
    expect(lateDays("2026-12-30", "2026-12-28")).toBe(0);
    expect(telHref("06 80 56 01 90")).toBe("tel:0680560190");
    expect(telHref("?")).toBeNull();
  });
  it("aucun des trois nouveaux profils n'ouvre les factures ni le catalogue", () => {
    for (const k of ["assistante", "conciergerie", "nettoyage"] as const) {
      const p = sanitizePerms(ROLES[k].perms);
      expect(pathAllowed(p, "/factures")).toBe(false);
      expect(pathAllowed(p, "/catalogue")).toBe(false);
      expect(pathAllowed(p, "/")).toBe(false);
    }
  });
});
