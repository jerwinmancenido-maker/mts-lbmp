/**
 * R2-09 follow-up (multi-pass fix round) — whether the Home launcher's
 * Device tile must flag that device setup needs attention.
 *
 * Judged from the NEWEST verdict per result field, mirroring the Device
 * Setup view's stated rule for the same history: the newest record that
 * speaks to a field carries that field's verdict (its printer diagnostic
 * breakdown is read from "the newest persisted diagnostic record"), and
 * an older record never overrides a newer one. The shell receives the
 * history newest-first (GET /hardware/tests reverses the append-order
 * store), so each field's current verdict is its value in the first
 * record — scanning from the head of the array — that actually tested
 * it: partial runs (e.g. the printer diagnostic) write "Not Tested" for
 * the fields they did not test, so "Not Tested" never counts as a
 * verdict, and an old "Fail" a re-test has since replaced no longer
 * sticks.
 *
 * A field no record has ever tested has no passing verdict, so setup
 * counts as needed — the same answer an empty history gives.
 */
import type { HardwareTestRecord } from "./types";

const RESULT_FIELDS = [
  "scannerResult",
  "printerResult",
  "cameraResult",
  "signatureResult",
  "pwaResult"
] as const;

type ResultField = (typeof RESULT_FIELDS)[number];

export function deviceNeedsSetup(tests: readonly HardwareTestRecord[]): boolean {
  for (const field of RESULT_FIELDS) {
    let verdict: HardwareTestRecord[ResultField] | undefined;
    for (const test of tests) {
      const value = test[field];
      if (value !== "Not Tested") {
        verdict = value;
        break;
      }
    }
    if (verdict !== "Pass") return true;
  }
  return false;
}
