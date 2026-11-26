/**
 * reveal-timing.ts — the stagger is a field, not a number.
 *
 * Every reveal in a product like this one ends up with the same line of code:
 * `delay(index * 40)`. One constant, one feeling, forever — a queue.
 *
 * The dithering shader in `visualizing-dithering-codrops` does something better
 * with a single timeline: it lets the caller choose the *field* the delay is
 * drawn from — cell index, row, column, random, or distance from a corner — and
 * the same animation reads as five different intentions.
 *
 * So: name the fields, keep them pure, and let the caller keep its budget. These
 * return a millisecond offset and nothing else, so a surface can hold its total
 * reveal inside the motion budget in `docs/design.md` § Motion budget.
 *
 * Fields:
 * - `uniform` — index order. A queue; correct when the order *is* the meaning.
 * - `sweep`  — index order, eased so the start is unhurried and the tail catches
 *   up. Reads as one gesture down the block rather than a metronome.
 * - `radial` — distance from the middle, nearest first. Reads as light arriving
 *   from behind the words, and suits anything that should bloom.
 */
export type RevealField = "uniform" | "sweep" | "radial";

interface RevealOptions {
  /** Total time the stagger may occupy, in ms. */
  budgetMs: number;
  /** Which field the offsets come from. */
  field?: RevealField;
  /** Reduced motion: everything at once. */
  disabled?: boolean;
}

/**
 * Delay for one unit of a reveal, in milliseconds.
 *
 * `index` is the unit's position and `count` how many units there are. Both are
 * required so the field can normalise: a field that cannot see the end cannot
 * ease toward it.
 */
export function revealDelayMs(
  index: number,
  count: number,
  { budgetMs, field = "uniform", disabled = false }: RevealOptions,
): number {
  if (disabled || count <= 1 || budgetMs <= 0) return 0;

  const progress = Math.min(Math.max(index, 0), count - 1) / (count - 1);

  switch (field) {
    case "radial": {
      // 0 at the centre of the block, 1 at either end. The middle is written
      // first and the edges gather toward it.
      const fromCentre = Math.abs(progress - 0.5) * 2;
      return Math.round(fromCentre * budgetMs);
    }
    case "sweep": {
      // Eased so the head of the block is unhurried and the tail closes fast —
      // one stroke, not one tick per unit.
      return Math.round(Math.pow(progress, 1.45) * budgetMs);
    }
    case "uniform":
    default:
      return Math.round(progress * budgetMs);
  }
}
