import { describe, it } from "node:test";
import assert from "node:assert/strict";
import handler from "../../api/card.js";
import { fetchGitHubProfile, friendlyErrorMessage, normalizeUsername } from "./github.js";

describe("normalizeUsername", () => {
  it("keeps a plain username", () => {
    assert.equal(normalizeUsername("octocat"), "octocat");
    assert.equal(normalizeUsername("  octocat "), "octocat");
  });

  it("strips a leading @", () => {
    assert.equal(normalizeUsername("@octocat"), "octocat");
  });

  it("strips a profile URL prefix and trailing slash", () => {
    assert.equal(normalizeUsername("https://github.com/octocat"), "octocat");
    assert.equal(normalizeUsername("http://www.github.com/octocat/"), "octocat");
  });

  it("strips a trailing .svg", () => {
    assert.equal(normalizeUsername("octocat.svg"), "octocat");
  });

  it("handles missing input", () => {
    assert.equal(normalizeUsername(null), "");
    assert.equal(normalizeUsername(undefined), "");
  });
});

describe("friendlyErrorMessage", () => {
  for (const [upstreamStatus, statusCode, message] of [
    [404, 404, "GitHub user not found"],
    [403, 429, "GitHub rate limit reached — try again later"],
    [429, 429, "GitHub rate limit reached — try again later"],
    [503, 502, "GitHub is unavailable right now"],
  ]) {
    it(`maps a GitHub ${upstreamStatus} response to ${statusCode} and short text`, async (t) => {
      t.mock.method(globalThis, "fetch", async () => new Response("upstream", { status: upstreamStatus }));
      await assert.rejects(fetchGitHubProfile("octocat"), (error) => {
        assert.equal(error.statusCode, statusCode);
        assert.equal(friendlyErrorMessage(error), message);
        return true;
      });
    });
  }

  it("uses a generic message for unexpected errors", () => {
    assert.equal(friendlyErrorMessage(new Error("内部エラー")), "Unexpected error");
  });

  for (const [description, upstreamFailure, diagnostic] of [
    [
      "a network rejection",
      () => Promise.reject(new TypeError("connection refused")),
      /connection refused/,
    ],
    [
      "an unreadable response",
      async () => ({ status: 503, ok: false, text: () => Promise.reject(new Error("stream interrupted")) }),
      /stream interrupted/,
    ],
    [
      "invalid JSON",
      async () => new Response("<html>upstream unavailable</html>"),
      /JSON|Unexpected token/,
    ],
  ]) {
    it(`classifies ${description} as GitHub unavailable`, async (t) => {
      t.mock.method(globalThis, "fetch", upstreamFailure);
      await assert.rejects(fetchGitHubProfile("octocat"), (error) => {
        assert.equal(error.statusCode, 502);
        assert.equal(friendlyErrorMessage(error), "GitHub is unavailable right now");
        assert.match(error.message, diagnostic);
        return true;
      });
    });
  }

  it("preserves the rate-limit status when the error body cannot be read", async (t) => {
    t.mock.method(globalThis, "fetch", async () => ({
      status: 429,
      ok: false,
      text: () => Promise.reject(new Error("stream interrupted")),
    }));
    await assert.rejects(fetchGitHubProfile("octocat"), (error) => {
      assert.equal(error.statusCode, 429);
      assert.equal(error.message, "stream interrupted");
      return true;
    });
  });
});

it("shows a short SVG message and returns 429 when GitHub rate-limits the card", async (t) => {
  const upstreamBody = JSON.stringify({ message: "API rate limit exceeded. ".repeat(12) });
  t.mock.method(globalThis, "fetch", async () => new Response(upstreamBody, { status: 429 }));
  const logError = t.mock.method(console, "error", () => {});
  const req = { method: "GET", url: "/api/card?username=octocat", headers: {} };
  const res = {
    setHeader() {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
    },
  };

  await handler(req, res);

  assert.equal(res.statusCode, 429);
  assert.match(res.body, /GitHub rate limit reached — try again later<\/text>/);
  assert.doesNotMatch(res.body, /API rate limit exceeded|"message"/);
  assert.match(logError.mock.calls[0].arguments[1], /API rate limit exceeded/);
});
