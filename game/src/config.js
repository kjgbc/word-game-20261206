// WORDFALL: the letter cascade. Fixed tuning for the well, the fall, the scoring.
export const COLS = 7;
export const ROWS = 8;
export const STEP = 1 / 60;

/** A tile takes this long to fall from the sky onto its stack. */
export const FALL_SECONDS = 0.32;
/** Seconds between new tiles at level 1, and how much faster each level gets. */
export const DROP_START = 1.15;
export const DROP_PER_LEVEL = 0.09;
export const DROP_MIN = 0.45;
/** Valid words needed to climb a level. */
export const WORDS_PER_LEVEL = 5;
/** A word must be at least this long to bank. */
export const MIN_WORD = 3;
/** Hints per game. */
export const HINTS = 3;
/** How often a falling tile is a wild star (counts as any letter). */
export const WILD_CHANCE = 0.045;
/** A column this tall or taller shows the danger glow. */
export const DANGER_HEIGHT = 6;

export const BEST_KEY = 'wordfall-best';

/** Scrabble-style letter values. */
export const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

/** How often each letter rains down, roughly English frequency (per thousand). */
export const LETTER_WEIGHTS = {
  A: 82, B: 15, C: 28, D: 43, E: 127, F: 22, G: 20, H: 61, I: 70, J: 2,
  K: 8, L: 40, M: 24, N: 68, O: 75, P: 19, Q: 1, R: 60, S: 63, T: 91,
  U: 28, V: 10, W: 24, X: 2, Y: 20, Z: 1,
};

/** Length multiplier on a banked word's letter points. */
export function lengthMultiplier(length) {
  if (length <= 3) return 1;
  if (length === 4) return 1.2;
  if (length === 5) return 1.5;
  if (length === 6) return 1.8;
  return 2.2;
}

/** Streak multiplier: consecutive banked words without a miss. */
export function streakMultiplier(streak) {
  return Math.min(3, 1 + 0.25 * Math.max(0, streak - 1));
}

/** Seconds between tile drops at this level. */
export function dropInterval(level) {
  return Math.max(DROP_MIN, DROP_START - DROP_PER_LEVEL * (level - 1));
}
