import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCacheSeconds } from "./respond.js";

describe("parseCacheSeconds", () => {
  it("returns 14400 when missing or non-numeric", () => {
    assert.equal(parseCacheSeconds(undefined), 14400);
    assert.equal(parseCacheSeconds(null), 14400);
    assert.equal(parseCacheSeconds(""), 14400);
    assert.equal(parseCacheSeconds("abc"), 14400);
  });

  it("clamps between 14400 and 86400", () => {
    assert.equal(parseCacheSeconds("60"), 14400);
    assert.equal(parseCacheSeconds("43200"), 43200);
    assert.equal(parseCacheSeconds("999999"), 86400);
  });
});
