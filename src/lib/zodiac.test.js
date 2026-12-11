import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { signFromBirthdate, validateZodiacParams } from "./zodiac.js";

describe("signFromBirthdate", () => {
  it("maps a real date to its sign", () => {
    assert.equal(signFromBirthdate("1995-04-24")?.id, "taurus");
    assert.equal(signFromBirthdate("1996-02-29")?.id, "pisces");
  });

  it("rejects impossible dates", () => {
    assert.equal(signFromBirthdate("1995-02-31"), null);
    assert.equal(signFromBirthdate("1995-04-31"), null);
    assert.equal(signFromBirthdate("1995-02-29"), null);
    assert.equal(signFromBirthdate("1995-13-01"), null);
    assert.equal(signFromBirthdate("1995-00-10"), null);
  });

  it("rejects other formats", () => {
    assert.equal(signFromBirthdate("04/24/1995"), null);
    assert.equal(signFromBirthdate("1995-4-24"), null);
  });
});

describe("validateZodiacParams", () => {
  it("passes when sign and birthdate are absent or valid", () => {
    assert.equal(validateZodiacParams({}), null);
    assert.equal(validateZodiacParams({ sign: "Leo" }), null);
    assert.equal(validateZodiacParams({ birthdate: "1995-04-24" }), null);
  });

  it("names the valid signs for an unknown sign", () => {
    const msg = validateZodiacParams({ sign: "lion" });
    assert.match(msg, /Unknown sign "lion"/);
    assert.match(msg, /aries, taurus, .*pisces/);
  });

  it("rejects a bad birthdate", () => {
    for (const birthdate of ["04/24/1995", "1995-02-31"]) {
      assert.equal(
        validateZodiacParams({ birthdate }),
        "birthdate must be a real date in YYYY-MM-DD",
      );
    }
  });
});
