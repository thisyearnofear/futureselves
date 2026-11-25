/**
 * Letter vignettes — the illuminated manuscript, once per night.
 *
 * design.md § The world has light, depth and weight: each transmission carries
 * exactly one in-world vignette, keyed to the letter's emotional register and
 * drawn from a pre-generated cache in the locked Night Letters style. It sits
 * in the letter like an engraving in a Victorian novel — small, edged in
 * darkness, never captioned, never behind the measure's text. One per letter.
 *
 * Register inference is a quiet keyword heuristic over the letter itself; ties
 * and silence fall to a deterministic hash of the transmission id, so the same
 * letter always carries the same illumination.
 */

const VIGNETTES = {
  warm: [
    require("@/assets/images/vignettes/warm-rain-desk.webp"),
    require("@/assets/images/vignettes/warm-fireside.webp"),
    require("@/assets/images/vignettes/warm-two-cups.webp"),
  ],
  difficult: [
    require("@/assets/images/vignettes/difficult-coldcoffee.webp"),
    require("@/assets/images/vignettes/difficult-storm.webp"),
  ],
  liminal: [
    require("@/assets/images/vignettes/liminal-train.webp"),
    require("@/assets/images/vignettes/liminal-hallway.webp"),
  ],
  triumphant: [
    require("@/assets/images/vignettes/triumphant-dawn.webp"),
    require("@/assets/images/vignettes/triumphant-open-door.webp"),
  ],
  grief: [
    require("@/assets/images/vignettes/grief-unlit-candle.webp"),
    require("@/assets/images/vignettes/grief-jetty.webp"),
  ],
} as const;

export type VignetteRegister = keyof typeof VIGNETTES;

const REGISTER_KEYWORDS: Record<VignetteRegister, string[]> = {
  warm: [
    "proud", "love", "warm", "home", "friend", "laugh", "held", "gentle",
    "kind", "thank", "care", "safe", "forgive", "enough",
  ],
  difficult: [
    "hard", "afraid", "fear", "sorry", "regret", "tired", "heavy", "doubt",
    "fail", "alone", "honest", "difficult", "avoid", "truth",
  ],
  liminal: [
    "wait", "becoming", "threshold", "almost", "change", "road", "leaving",
    "moving", "between", "soon", "journey", "one day", "meanwhile",
  ],
  triumphant: [
    "done", "did it", "won", "finally", "light", "open", "free", "begin",
    "morning", "shipped", "built", "made it", "proud of you",
  ],
  grief: [
    "gone", "miss", "lost", "empty", "died", "death", "memory of", "absence",
    "goodbye", "grief", "silent", "no longer",
  ],
};

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function inferRegister(text: string): VignetteRegister | null {
  const lower = text.toLowerCase();
  let best: VignetteRegister | null = null;
  let bestScore = 0;
  for (const register of Object.keys(REGISTER_KEYWORDS) as VignetteRegister[]) {
    const score = REGISTER_KEYWORDS[register].reduce(
      (acc, kw) => acc + (lower.includes(kw) ? 1 : 0),
      0,
    );
    if (score > bestScore) {
      bestScore = score;
      best = register;
    }
  }
  return bestScore >= 2 ? best : null;
}

/**
 * The illumination for a letter: register-matched when the letter's language
 * tells us its weather, otherwise a deterministic draw so a given letter
 * always opens to the same scene.
 */
export function pickVignette(transmission: { id: string; text: string }): {
  source: number;
  register: VignetteRegister;
} {
  const register = inferRegister(transmission.text) ?? "liminal";
  const pool = VIGNETTES[register];
  const index = hashId(transmission.id) % pool.length;
  return { source: pool[index], register };
}
