/**
 * R2-09 — the one launcher emphasis rule, shared by the Home tiles and every
 * module tile grid (both render through the same .homeTile classes, so the
 * same tone must mean the same thing on every launcher):
 *
 * A tile's emphasis follows what the tile asks of the user: DARK for the
 * module's primary action, for urgent work (a failure, a problem queue, or
 * items awaiting approval), or for a pending backlog of 3 or more; MEDIUM
 * for a small pending backlog (1–2 items); LIGHT when nothing is pending —
 * records, browse, and inventory tiles stay light however many records they
 * hold (their counts drive the badge only, never the emphasis).
 *
 * Callers pass the tile's pending-work count — items awaiting the user's
 * action, never a records/inventory total — and whether the tile is
 * currently urgent. Primary-action tiles pass tone "dark" directly and
 * reference tiles pass "light"; every other tile takes its tone here.
 */
export type TileTone = "light" | "medium" | "dark";

export function tileToneForPending(count: number, urgent = false): TileTone {
  if (urgent || count >= 3) return "dark";
  if (count > 0) return "medium";
  return "light";
}
