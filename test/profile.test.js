import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import handler from "../api/profile.js";

const originalFetch = globalThis.fetch;
const originalConsoleError = console.error;

function createRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(name, value) {
      headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  console.error = originalConsoleError;
});

describe("api/profile handler", () => {
  it("returns a friendly 429 error without leaking raw upstream JSON on rate limit", async () => {
    const rawUpstream = JSON.stringify({
      message: "API rate limit exceeded for 192.0.2.1. (But here's the good news...)",
      documentation_url: "https://docs.github.com/rest/overview/resources-in-the-global-api-rate-limit",
    });
    const logged = [];
    console.error = (...args) => logged.push(args.join(" "));
    globalThis.fetch = async () =>
      new Response(rawUpstream, { status: 403, headers: { "content-type": "application/json" } });

    const req = { method: "GET", url: "/api/profile?username=octocat", headers: { host: "localhost" } };
    const res = createRes();

    await handler(req, res);

    assert.equal(res.statusCode, 429);
    assert.deepEqual(res.body, { error: "GitHub rate limit reached — try again later" });
    assert.ok(!JSON.stringify(res.body).includes("API rate limit exceeded"));
    assert.ok(logged.some((line) => line.includes("GitHub API error (403)")));
  });
});
