import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getSignById } from "../lib/zodiac.js";
import { computeCompatibility, WHEEL } from "../lib/compat.js";
import { renderCompatCard } from "./compat.js";

function render(id1, id2, extra = {}) {
  const zodiacs = [getSignById(id1), getSignById(id2)];
  return renderCompatCard({
    people: [{ login: "alice" }, { login: "bob" }],
    zodiacs,
    result: computeCompatibility(id1, id2, { login1: "alice", login2: "bob" }),
    ...extra,
  });
}

describe("renderCompatCard", () => {
  it("renders every sign pair with unique ids and balanced tags", () => {
    for (const a of WHEEL) {
      for (const b of WHEEL) {
        const svg = render(a, b);
        const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
        assert.equal(new Set(ids).size, ids.length, `duplicate ids for ${a}/${b}`);
        for (const tag of ["svg", "g", "text", "mask", "defs", "linearGradient"]) {
          const open = (svg.match(new RegExp(`<${tag}[ >]`, "g")) || []).length;
          const close = (svg.match(new RegExp(`</${tag}>`, "g")) || []).length;
          assert.equal(open, close, `<${tag}> balance for ${a}/${b}`);
        }
      }
    }
  });

  it("defaults to 480px wide and clamps width", () => {
    assert.match(render("leo", "aries"), /<svg width="480" height="256"/);
    assert.match(render("leo", "aries", { meta: { width: 5000 } }), /<svg width="900" height="480"/);
    assert.match(render("leo", "aries", { meta: { width: 10 } }), /<svg width="240" height="128"/);
  });

  it("escapes display names", () => {
    const svg = renderCompatCard({
      people: [{ login: "alice", display: "<script>&" }, { login: "bob" }],
      zodiacs: [getSignById("leo"), getSignById("virgo")],
      result: computeCompatibility("leo", "virgo"),
    });
    assert.ok(!svg.includes("<script>"));
    assert.match(svg, /&lt;script&gt;&amp;/);
  });

  it("shows the aspect, element pairing, score and one-liner", () => {
    const result = computeCompatibility("aries", "cancer", { login1: "alice", login2: "bob" });
    const svg = render("aries", "cancer");
    assert.match(svg, />Square</);
    assert.match(svg, />CREATIVE TENSION</);
    assert.match(svg, />Fire \+ Water</);
    assert.ok(svg.includes(`>${result.score}<`));
    assert.ok(svg.includes("Spicy code reviews"));
  });
});
