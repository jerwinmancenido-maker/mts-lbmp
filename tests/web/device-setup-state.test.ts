import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { deviceNeedsSetup } from "../../apps/web/src/app/ui/device-setup-state";
import type { HardwareTestRecord } from "../../apps/web/src/app/ui/types";

/**
 * R2-09 follow-up — the Home Device tile's urgent flag stuck dark forever
 * after any historical hardware-test failure: tileCountForTab and
 * tileToneForTab each computed deviceNeedsSetup as "any record in the
 * append-only history has any Fail", so one Fail in March plus a Pass on
 * re-test still flagged the device, with no in-app way to clear it. The
 * shared helper in device-setup-state.ts now judges by the newest verdict
 * per field, mirroring the Device Setup view's stated rule (its printer
 * diagnostic breakdown is read from the newest persisted record that
 * speaks to it): a field's verdict is its value in the newest record that
 * actually tested it — partial runs write "Not Tested" for untested
 * fields — and a field never tested has no passing verdict, so setup
 * counts as needed.
 *
 * The shell receives the history NEWEST-FIRST (GET /hardware/tests
 * reverses the append-order store), so the histories below are written
 * newest record first, exactly as the helper sees them.
 */
let seq = 0;
function record(overrides: Partial<HardwareTestRecord> = {}): HardwareTestRecord {
  seq += 1;
  return {
    id: `hw_test_${seq}`,
    deviceName: "NB80 Android POS - Receiving 1",
    scannerResult: "Pass",
    printerResult: "Pass",
    cameraResult: "Pass",
    signatureResult: "Pass",
    pwaResult: "Pass",
    createdAt: new Date(Date.UTC(2026, 0, seq)).toISOString(),
    ...overrides
  };
}

const FAIL_ALL: Partial<HardwareTestRecord> = {
  scannerResult: "Fail",
  printerResult: "Fail",
  cameraResult: "Fail",
  signatureResult: "Fail",
  pwaResult: "Fail"
};

/** A printer-diagnostic-style record: only the printer field was tested. */
function diagnosticRecord(printerResult: "Pass" | "Fail"): HardwareTestRecord {
  return record({
    scannerResult: "Not Tested",
    printerResult,
    cameraResult: "Not Tested",
    signatureResult: "Not Tested",
    pwaResult: "Not Tested",
    notes: "Printer diagnostic: measured run"
  });
}

describe("deviceNeedsSetup — newest verdict per field (R2-09 follow-up)", () => {
  test("empty history needs setup", () => {
    expect(deviceNeedsSetup([])).toBe(true);
  });

  test("a single all-Pass record does not need setup", () => {
    expect(deviceNeedsSetup([record()])).toBe(false);
  });

  test("an old Fail replaced by a newest Pass per field does not need setup", () => {
    // [newest: all Pass, oldest: all Fail]
    expect(deviceNeedsSetup([record(), record(FAIL_ALL)])).toBe(false);
  });

  test("a newest Fail needs setup", () => {
    // [newest: scanner Fail, oldest: all Pass]
    expect(deviceNeedsSetup([record({ scannerResult: "Fail" }), record()])).toBe(true);
  });

  test("mixed fields: one field's newest verdict is Fail, the rest Pass", () => {
    // [newest: camera Fail, older records all Pass]
    expect(deviceNeedsSetup([record({ cameraResult: "Fail" }), record(), record()])).toBe(true);
  });

  test("a field no record has ever tested needs setup", () => {
    const history = [
      record({ pwaResult: "Not Tested" }),
      record({ pwaResult: "Not Tested" })
    ];
    expect(deviceNeedsSetup(history)).toBe(true);
  });

  test("a record that tested nothing needs setup", () => {
    const untouched = record({
      scannerResult: "Not Tested",
      printerResult: "Not Tested",
      cameraResult: "Not Tested",
      signatureResult: "Not Tested",
      pwaResult: "Not Tested"
    });
    expect(deviceNeedsSetup([untouched])).toBe(true);
  });

  test("a partial run does not erase another field's newest verdict", () => {
    // [newest: printer diagnostic (Pass, scanner untested),
    //  oldest: full save with scanner Fail] — the scanner's newest tested
    // verdict is still the Fail, so setup is still needed.
    expect(deviceNeedsSetup([diagnosticRecord("Pass"), record({ scannerResult: "Fail" })])).toBe(true);
  });

  test("a partial run's own field verdict is the one that counts for that field", () => {
    // Printer failed in the older full save, then the diagnostic
    // re-tested the printer and it passed; every other field's newest
    // tested verdict is the full save's Pass.
    expect(deviceNeedsSetup([diagnosticRecord("Pass"), record({ printerResult: "Fail" })])).toBe(false);
    // And the mirror: everything passed, then the diagnostic fails the printer.
    expect(deviceNeedsSetup([diagnosticRecord("Fail"), record()])).toBe(true);
  });
});

describe("device setup wiring (R2-09 follow-up)", () => {
  const shell = readFileSync(new URL("../../apps/web/src/app/ui/app-shell.tsx", import.meta.url), "utf8");

  test("both tile functions judge device setup through the shared helper", () => {
    expect(shell).toContain('from "./device-setup-state"');
    expect(shell).toContain('tab === "hardware" && deviceNeedsSetup(hardwareTests);');
    expect(shell).toContain("deviceNeedsSetup(hardwareTests) ? 1 : 0;");
  });

  test("the sticky any-Fail-in-history computation is gone", () => {
    expect(shell).not.toContain("hardwareTests.some((test) => [test.scannerResult");
    expect(shell).not.toContain('test.pwaResult].includes("Fail")');
  });

  test("the Customers Billing tile grades by its pending-customer count", () => {
    expect(shell).toContain(
      'tone: tileToneForPending(visibleCustomers.filter((customer) => customer.status === "Pending").length)'
    );
  });
});
