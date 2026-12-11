import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import handler from "../api/compat.js";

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
    send(payload) {
      this.body = payload;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

/** Fake GitHub: /users/<login> echoes the login (in canonical case) with a name. */
function fakeGitHub(calls = []) {
  return async (url) => {
    calls.push(String(url));
    const login = decodeURIComponent(String(url).split("/users/")[1]);
    if (login.toLowerCase() === "ghost-404") {
      return new Response('{"message":"Not Found"}', { status: 404 });
    }
    return Response.json({ login, name: `${login} Name` });
  };
}

async function call(query) {
  const res = createRes();
  await handler({ method: "GET", url: `/api/compat?${query}`, headers: { host: "localhost" } }, res);
  return res;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  console.error = originalConsoleError;
});

describe("api/compat handler", () => {
  it("renders both signs, the aspect and the score with 4h cache", async () => {
    const calls = [];
    globalThis.fetch = fakeGitHub(calls);
    const res = await call("user1=alice&user2=@bob&sign1=leo&sign2=sagittarius&width=600");

    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["Content-Type"], "image/svg+xml; charset=utf-8");
    assert.equal(res.headers["Cache-Control"], "public, max-age=14400, s-maxage=14400");
    assert.match(res.body, /^<\?xml/);
    assert.match(res.body, /width="600" height="320"/);
    assert.match(res.body, />LEO</);
    assert.match(res.body, />SAGITTARIUS</);
    assert.match(res.body, />Trine</);
    assert.match(res.body, />Fire \+ Fire</);
    assert.match(res.body, />alice</);
    assert.match(res.body, />bob</);
    assert.equal(calls.length, 2, "one GitHub call per user");
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(res.body), "no external URLs in the SVG");
  });

  it("maps birthdates and accepts profile URLs and name overrides", async () => {
    globalThis.fetch = fakeGitHub();
    const res = await call(
      "user1=https://github.com/alice&user2=bob&birthdate1=1990-04-01&birthdate2=1990-10-01&name1=Al&name2=Bobby",
    );
    assert.equal(res.statusCode, 200);
    assert.match(res.body, />ARIES</);
    assert.match(res.body, />LIBRA</);
    assert.match(res.body, />Opposition</);
    assert.match(res.body, />Al</);
    assert.match(res.body, />Bobby</);
  });

  it("is symmetric in score when the users are swapped", async () => {
    globalThis.fetch = fakeGitHub();
    const score = (body) => Number(/font-size="30" font-weight="700">(\d+)</.exec(body)[1]);
    const a = await call("user1=alice&user2=bob");
    const b = await call("user1=bob&user2=alice");
    assert.equal(score(a.body), score(b.body));
  });

  for (const [query, message] of [
    ["user2=bob", "Missing ?user1= parameter"],
    ["user1=alice", "Missing ?user2= parameter"],
    ["user1=bad_name!&user2=bob", "Invalid GitHub username for user1"],
    ["user1=alice&user2=bob&sign2=ophiuchus", "user2: Unknown sign"],
    ["user1=alice&user2=bob&birthdate1=1990-02-31", "user1: birthdate must be a real date"],
  ]) {
    it(`rejects ${query} with a 400 error card`, async () => {
      let fetched = false;
      globalThis.fetch = async () => {
        fetched = true;
        throw new Error("should not fetch");
      };
      const res = await call(query);
      assert.equal(res.statusCode, 400);
      assert.equal(res.headers["Cache-Control"], "no-store");
      assert.ok(res.body.includes(message.replace(/&/g, "&amp;").slice(0, 40)), res.body);
      assert.equal(fetched, false);
    });
  }

  it("shows a friendly 404 when a user does not exist", async () => {
    globalThis.fetch = fakeGitHub();
    console.error = () => {};
    const res = await call("user1=alice&user2=ghost-404");
    assert.equal(res.statusCode, 404);
    assert.match(res.body, /GitHub user not found/);
  });

  it("never leaks raw upstream text on rate limit", async () => {
    console.error = () => {};
    globalThis.fetch = async () =>
      new Response('{"message":"API rate limit exceeded for 192.0.2.1."}', { status: 403 });
    const res = await call("user1=alice&user2=bob");
    assert.equal(res.statusCode, 429);
    assert.match(res.body, /GitHub rate limit reached/);
    assert.ok(!res.body.includes("192.0.2.1"));
  });

  it("rejects non-GET", async () => {
    const res = createRes();
    await handler({ method: "POST", url: "/api/compat", headers: {} }, res);
    assert.equal(res.statusCode, 405);
  });
});
