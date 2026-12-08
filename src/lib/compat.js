/**
 * Developer compatibility between two western zodiac signs.
 *
 * Scoring (deterministic, 0–100):
 *
 *   score = clamp(ASPECT.base + ELEMENT_PAIR.bonus + chemistry, 0, 100)
 *
 * 1. Aspect — the distance between the two signs on the zodiac wheel
 *    (0–6 steps, whichever way round is shorter):
 *      0 conjunction   82  harmonious (same sign)
 *      1 semi-sextile  62  neutral
 *      2 sextile       84  harmonious
 *      3 square        46  tension
 *      4 trine         90  harmonious
 *      5 quincunx      56  neutral
 *      6 opposition    72  attraction of opposites
 * 2. Element pairing bonus:
 *      same element +6 · fire+air / earth+water +4 · fire+earth / air+water 0
 *      earth+air -2 · fire+water -4
 * 3. Chemistry — an optional, symmetric -3..+3 nudge hashed from both
 *    logins (order and case don't matter), so two pairs with the same signs
 *    don't always get the same number. Without a seed it is 0.
 */
import { getSignById } from "./zodiac.js";

/** Wheel order starting at Aries; index difference = zodiac distance. */
export const WHEEL = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
];

export const ELEMENTS = {
  aries: "fire",
  leo: "fire",
  sagittarius: "fire",
  taurus: "earth",
  virgo: "earth",
  capricorn: "earth",
  gemini: "air",
  libra: "air",
  aquarius: "air",
  cancer: "water",
  scorpio: "water",
  pisces: "water",
};

/** Indexed by zodiac distance (0–6). */
export const ASPECTS = [
  {
    id: "conjunction",
    name: "Conjunction",
    kind: "harmonious",
    base: 82,
    line: "Same sign, same keybindings: you finish each other's commits.",
  },
  {
    id: "semi-sextile",
    name: "Semi-sextile",
    kind: "neutral",
    base: 62,
    line: "Wheel neighbours: polite PRs, separate branches, no drama.",
  },
  {
    id: "sextile",
    name: "Sextile",
    kind: "harmonious",
    base: 84,
    line: "Easy pair-programming: friendly reviews and quick LGTMs.",
  },
  {
    id: "square",
    name: "Square",
    kind: "tension",
    base: 46,
    line: "Spicy code reviews, but the friction ships sharper code.",
  },
  {
    id: "trine",
    name: "Trine",
    kind: "harmonious",
    base: 90,
    line: "Effortless flow: merges land green on the first try.",
  },
  {
    id: "quincunx",
    name: "Quincunx",
    kind: "neutral",
    base: 56,
    line: "Different stacks, different hours: async collaboration wins.",
  },
  {
    id: "opposition",
    name: "Opposition",
    kind: "attraction",
    base: 72,
    line: "Opposites attract: one writes the code, the other finds the edge cases.",
  },
];

/** Keyed by the two element names sorted alphabetically and joined with "+". */
export const ELEMENT_PAIRS = {
  "fire+fire": { bonus: 6, label: "same wavelength" },
  "earth+earth": { bonus: 6, label: "same wavelength" },
  "air+air": { bonus: 6, label: "same wavelength" },
  "water+water": { bonus: 6, label: "same wavelength" },
  "air+fire": { bonus: 4, label: "fanning the flames" },
  "earth+water": { bonus: 4, label: "things grow here" },
  "earth+fire": { bonus: 0, label: "forge and anvil" },
  "air+water": { bonus: 0, label: "clouds and rain" },
  "air+earth": { bonus: -2, label: "big ideas, firm ground" },
  "fire+water": { bonus: -4, label: "full steam ahead" },
};

const CHEMISTRY_RANGE = 3;

function signId(sign) {
  return String(sign?.id ?? sign ?? "").toLowerCase();
}

/** Shortest step count between two signs on the wheel (0–6). */
export function zodiacDistance(a, b) {
  const i = WHEEL.indexOf(signId(a));
  const j = WHEEL.indexOf(signId(b));
  if (i < 0 || j < 0) throw new Error(`Unknown sign: ${i < 0 ? a : b}`);
  const d = Math.abs(i - j);
  return Math.min(d, 12 - d);
}

export function elementPairKey(a, b) {
  return [ELEMENTS[signId(a)], ELEMENTS[signId(b)]].sort().join("+");
}

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Symmetric -3..+3 nudge from two logins; 0 when either is missing. */
export function chemistry(login1, login2) {
  if (!login1 || !login2) return 0;
  const key = [String(login1).toLowerCase(), String(login2).toLowerCase()].sort().join("|");
  return (hashString(key) % (CHEMISTRY_RANGE * 2 + 1)) - CHEMISTRY_RANGE;
}

/**
 * @param {string|{id:string}} sign1
 * @param {string|{id:string}} sign2
 * @param {{ login1?: string, login2?: string }} [seed]
 */
export function computeCompatibility(sign1, sign2, { login1, login2 } = {}) {
  const distance = zodiacDistance(sign1, sign2);
  const aspect = ASPECTS[distance];
  const pairKey = elementPairKey(sign1, sign2);
  const pair = ELEMENT_PAIRS[pairKey];
  const nudge = chemistry(login1, login2);
  const score = Math.max(0, Math.min(100, aspect.base + pair.bonus + nudge));
  const [e1, e2] = [ELEMENTS[signId(sign1)], ELEMENTS[signId(sign2)]];
  return {
    distance,
    aspect: { id: aspect.id, name: aspect.name, kind: aspect.kind },
    elements: {
      key: pairKey,
      first: e1,
      second: e2,
      label: pair.label,
      bonus: pair.bonus,
    },
    chemistry: nudge,
    score,
    line: aspect.line,
    sign1: getSignById(signId(sign1)),
    sign2: getSignById(signId(sign2)),
  };
}
