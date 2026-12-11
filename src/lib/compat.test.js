import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ASPECTS,
  ELEMENT_PAIRS,
  WHEEL,
  chemistry,
  computeCompatibility,
  elementPairKey,
  zodiacDistance,
} from "./compat.js";

describe("zodiacDistance", () => {
  it("takes the shorter way round the wheel", () => {
    assert.equal(zodiacDistance("aries", "aries"), 0);
    assert.equal(zodiacDistance("aries", "taurus"), 1);
    assert.equal(zodiacDistance("aries", "pisces"), 1);
    assert.equal(zodiacDistance("capricorn", "aries"), 3);
    assert.equal(zodiacDistance("aries", "libra"), 6);
    assert.equal(zodiacDistance("pisces", "virgo"), 6);
    assert.equal(zodiacDistance("sagittarius", "taurus"), 5);
  });

  it("is symmetric and never above 6 for all 144 pairs", () => {
    for (const a of WHEEL) {
      for (const b of WHEEL) {
        const d = zodiacDistance(a, b);
        assert.ok(d >= 0 && d <= 6);
        assert.equal(d, zodiacDistance(b, a));
      }
    }
  });

  it("accepts sign objects and any case", () => {
    assert.equal(zodiacDistance({ id: "leo" }, "SAGITTARIUS"), 4);
  });

  it("throws on unknown signs", () => {
    assert.throws(() => zodiacDistance("aries", "ophiuchus"), /Unknown sign/);
  });
});

describe("aspect by distance", () => {
  const cases = [
    [0, "aries", "aries", "conjunction", "harmonious"],
    [1, "aries", "taurus", "semi-sextile", "neutral"],
    [2, "aries", "gemini", "sextile", "harmonious"],
    [3, "aries", "cancer", "square", "tension"],
    [4, "aries", "leo", "trine", "harmonious"],
    [5, "aries", "virgo", "quincunx", "neutral"],
    [6, "aries", "libra", "opposition", "attraction"],
  ];
  for (const [distance, a, b, id, kind] of cases) {
    it(`distance ${distance} (${a}/${b}) is a ${id}`, () => {
      const result = computeCompatibility(a, b);
      assert.equal(result.distance, distance);
      assert.equal(result.aspect.id, id);
      assert.equal(result.aspect.kind, kind);
      assert.equal(result.line, ASPECTS[distance].line);
      assert.ok(result.line.length > 0 && result.line.length <= 80);
    });
  }

  it("ranks trine > sextile > conjunction > opposition > neutral > square", () => {
    const base = Object.fromEntries(ASPECTS.map((a) => [a.id, a.base]));
    assert.ok(base.trine > base.sextile);
    assert.ok(base.sextile > base.conjunction);
    assert.ok(base.conjunction > base.opposition);
    assert.ok(base.opposition > base["semi-sextile"]);
    assert.ok(base["semi-sextile"] > base.quincunx);
    assert.ok(base.quincunx > base.square);
  });
});

describe("element pairings", () => {
  const cases = [
    ["aries", "leo", "fire+fire", 6],
    ["taurus", "virgo", "earth+earth", 6],
    ["gemini", "libra", "air+air", 6],
    ["cancer", "scorpio", "water+water", 6],
    ["aries", "gemini", "air+fire", 4],
    ["taurus", "cancer", "earth+water", 4],
    ["aries", "taurus", "earth+fire", 0],
    ["gemini", "cancer", "air+water", 0],
    ["taurus", "gemini", "air+earth", -2],
    ["aries", "cancer", "fire+water", -4],
  ];
  it("covers every unordered element pairing", () => {
    assert.equal(Object.keys(ELEMENT_PAIRS).length, 10);
    assert.deepEqual(
      new Set(cases.map((c) => c[2])),
      new Set(Object.keys(ELEMENT_PAIRS)),
    );
  });
  for (const [a, b, key, bonus] of cases) {
    it(`${a} + ${b} is ${key} (${bonus >= 0 ? "+" : ""}${bonus})`, () => {
      assert.equal(elementPairKey(a, b), key);
      assert.equal(elementPairKey(b, a), key);
      const result = computeCompatibility(a, b);
      assert.equal(result.elements.key, key);
      assert.equal(result.elements.bonus, bonus);
      assert.equal(result.score, ASPECTS[result.distance].base + bonus);
    });
  }
});

describe("computeCompatibility score", () => {
  it("is in 0-100, symmetric and deterministic for all 144 pairs", () => {
    for (const a of WHEEL) {
      for (const b of WHEEL) {
        const ab = computeCompatibility(a, b, { login1: "alice", login2: "bob" });
        const ba = computeCompatibility(b, a, { login1: "bob", login2: "alice" });
        assert.ok(Number.isInteger(ab.score));
        assert.ok(ab.score >= 0 && ab.score <= 100);
        assert.equal(ab.score, ba.score);
        assert.deepEqual(ab, computeCompatibility(a, b, { login1: "alice", login2: "bob" }));
      }
    }
  });

  it("matches the documented formula", () => {
    // Leo + Sagittarius: trine (90) + fire+fire (+6), no logins → 96
    assert.equal(computeCompatibility("leo", "sagittarius").score, 96);
    // Aries + Cancer: square (46) + fire+water (-4) → 42
    assert.equal(computeCompatibility("aries", "cancer").score, 42);
    // Aries + Libra: opposition (72) + air+fire (+4) → 76
    assert.equal(computeCompatibility("aries", "libra").score, 76);
    const nudge = chemistry("alice", "bob");
    assert.equal(
      computeCompatibility("leo", "sagittarius", { login1: "alice", login2: "bob" }).score,
      96 + nudge,
    );
  });

  it("returns the sign records for rendering", () => {
    const result = computeCompatibility("virgo", "pisces");
    assert.equal(result.sign1.sign, "Virgo");
    assert.equal(result.sign2.sign, "Pisces");
    assert.equal(result.elements.first, "earth");
    assert.equal(result.elements.second, "water");
  });
});

describe("chemistry", () => {
  it("is symmetric, case-insensitive and within -3..+3", () => {
    const logins = ["alice", "bob", "octocat", "torvalds", "seuthootDev", "gaearon"];
    const seen = new Set();
    for (const a of logins) {
      for (const b of logins) {
        const c = chemistry(a, b);
        assert.ok(Number.isInteger(c) && c >= -3 && c <= 3);
        assert.equal(c, chemistry(b.toUpperCase(), a));
        seen.add(c);
      }
    }
    assert.ok(seen.size > 1, "should vary between pairs");
  });

  it("is 0 without both logins", () => {
    assert.equal(chemistry("alice", ""), 0);
    assert.equal(chemistry(undefined, "bob"), 0);
  });
});
