import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { tileToneForPending } from "../../apps/web/src/app/ui/tile-tone";

/**
 * R2-09 — launcher tile emphasis follows no consistent rule.
 *
 * The Home tiles graded emphasis by pending-work count (dark when urgent or
 * count >= 3, medium at 1–2, light at 0) while the module tile grids each
 * hand-wrote their own tones: queue tiles went dark at a single pending
 * item, records tiles went dark/medium merely because records existed, and
 * the launcher fallback was binary (dark on any count). The stated rule now
 * lives in tile-tone.ts and every launcher surface follows it: dark for a
 * module's primary action, urgent work, or a pending backlog of 3+; medium
 * for 1–2 pending; light when nothing is pending — records, browse, and
 * inventory tiles stay light however many records they hold.
 */
describe("tileToneForPending — the one launcher emphasis rule (R2-09)", () => {
  test("nothing pending is light", () => {
    expect(tileToneForPending(0)).toBe("light");
  });

  test("a small pending backlog (1-2 items) is medium", () => {
    expect(tileToneForPending(1)).toBe("medium");
    expect(tileToneForPending(2)).toBe("medium");
  });

  test("a pending backlog of 3 or more is dark", () => {
    expect(tileToneForPending(3)).toBe("dark");
    expect(tileToneForPending(24)).toBe("dark");
  });

  test("urgent work is dark at any count", () => {
    expect(tileToneForPending(0, true)).toBe("dark");
    expect(tileToneForPending(1, true)).toBe("dark");
  });
});

describe("launcher emphasis wiring (R2-09)", () => {
  const shell = readFileSync(new URL("../../apps/web/src/app/ui/app-shell.tsx", import.meta.url), "utf8");

  test("the shell takes tile tones from the shared rule module", () => {
    expect(shell).toContain('from "./tile-tone"');
    expect(shell).toContain("return tileToneForPending(count, urgent);");
  });

  test("the module launcher fallback grades by pending count, not binary dark-on-any-count", () => {
    expect(shell).toContain("const tone = action.tone ?? tileToneForPending(count);");
    expect(shell).not.toContain('count > 0 ? "dark" : "light"');
  });

  test("records tiles never take emphasis from their record counts", () => {
    expect(shell).not.toContain('tone: hardwareTests.length ? "medium" : "light"');
    expect(shell).not.toContain('tone: auditLogs.length ? "dark" : "light"');
    expect(shell).not.toContain('tone: visibleCustomers.length ? "dark" : "light"');
    expect(shell).toContain('if (tab === "admin") return "light";');
  });

  test("pending-work queue tiles grade through the shared rule", () => {
    for (const call of [
      'tileToneForPending(cargoFilterCount("Waiting"))',
      'tileToneForPending(cargoFilterCount("Moving"))',
      'tileToneForPending(cargoFilterCount("Delivery"))',
      "tileToneForPending(activeTrips.length)",
      "tileToneForPending(arrivedPackages.length)",
      "tileToneForPending(readyPackages.length)",
      "tileToneForPending(unpaidPackages.length)",
      "tileToneForPending(packagesNeedingPrice.length)"
    ]) {
      expect(shell).toContain(call);
    }
    expect(shell).not.toContain('tone: unpaidPackages.length ? "dark" : "light"');
    expect(shell).not.toContain('tone: packagesNeedingPrice.length ? "medium" : "light"');
    expect(shell).not.toContain('tone: visibleCustomers.some((customer) => customer.status === "Pending") ? "dark" : "light"');
  });
});
