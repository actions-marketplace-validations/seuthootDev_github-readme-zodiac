import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validateZodiacParams } from "../src/lib/zodiac.js";

const SCRIPT = fileURLToPath(new URL("./update-gist.js", import.meta.url));

// Preloaded before update-gist.js runs. Any GitHub request is recorded on
// stdout and failed so the test never touches the network.
const FETCH_STUB = `data:text/javascript,${encodeURIComponent(`
globalThis.fetch = async () => {
  console.log("FETCH_CALLED");
  throw new Error("fetch disabled in update-gist test");
};
`)}`;

const BASE_ENV = {
  INPUT_GH_TOKEN: "x",
  INPUT_GIST_ID: "y",
  INPUT_USERNAME: "octocat",
};

// Host env must not leak zodiac inputs or credentials into the child process.
function cleanEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (
      /^(INPUT_)?(SIGN|BIRTHDATE|NAME|ROLE)$/.test(key) ||
      ["GH_TOKEN", "GITHUB_TOKEN", "GIST_ID", "ZODIAC_USERNAME", "GH_USER"].includes(key)
    ) {
      delete env[key];
    }
  }
  return env;
}

function runGist(extraEnv) {
  return spawnSync(process.execPath, ["--import", FETCH_STUB, SCRIPT], {
    env: { ...cleanEnv(), ...BASE_ENV, ...extraEnv },
    encoding: "utf8",
  });
}

describe("update-gist action inputs", () => {
  it("rejects an unknown sign before any GitHub request", () => {
    const result = runGist({ INPUT_SIGN: "leoo" });
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(validateZodiacParams({ sign: "leoo" })));
    assert.ok(!result.stdout.includes("FETCH_CALLED"));
  });

  it("rejects an impossible birthdate before any GitHub request", () => {
    const result = runGist({ INPUT_BIRTHDATE: "1995-02-31" });
    assert.equal(result.status, 1);
    assert.ok(
      result.stderr.includes(validateZodiacParams({ birthdate: "1995-02-31" })),
    );
    assert.ok(!result.stdout.includes("FETCH_CALLED"));
  });

  it("accepts a valid sign and continues to fetch", () => {
    const unknownSign = validateZodiacParams({ sign: "leoo" });
    const result = runGist({ INPUT_SIGN: "Leo" });
    assert.ok(result.stdout.includes("FETCH_CALLED"));
    assert.ok(!result.stderr.includes(unknownSign));
  });

  it("treats empty Action inputs (unset optional inputs) as not given", () => {
    // Actions passes INPUT_<NAME>="" for optional inputs the workflow leaves out.
    const result = runGist({ INPUT_SIGN: "", INPUT_BIRTHDATE: "  " });
    assert.ok(result.stdout.includes("FETCH_CALLED"));
    assert.equal(result.stderr.includes("Unknown sign"), false);
    assert.equal(result.stderr.includes("birthdate must be"), false);
  });

  it("accepts a real birthdate and continues to fetch", () => {
    const result = runGist({ INPUT_BIRTHDATE: "1996-02-29" });
    assert.ok(result.stdout.includes("FETCH_CALLED"));
    assert.equal(result.stderr.includes("birthdate must be"), false);
  });
});
