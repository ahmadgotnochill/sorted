import test from "node:test";
import assert from "node:assert/strict";
import { describeChanges } from "../src/lib/history.js";

test("changes are listed in a fixed order with readable labels", () => {
  const out = describeChanges({
    body: { from: "a", to: "b" },
    title: { from: "Quiz 3", to: "Quiz 3 (moved)" },
    due: { from: { at: "2026-12-11T09:00:00Z", has_time: true }, to: { at: "2026-12-14T09:00:00Z", has_time: true } },
  });
  assert.deepEqual(out.map((c) => c.label), ["Due date", "Title", "Message"]);
  assert.equal(out[1].from, "Quiz 3");
  assert.equal(out[0].to.at, "2026-12-14T09:00:00Z");
});

test("a link going from nothing to something is kept", () => {
  assert.deepEqual(describeChanges({ url: { from: null, to: "https://x.com" } }), [{ key: "url", label: "Link", from: null, to: "https://x.com" }]);
});

test("malformed or unknown history never crashes the page", () => {
  assert.deepEqual(describeChanges(null), []);
  assert.deepEqual(describeChanges("nope"), []);
  assert.deepEqual(describeChanges({ title: "x", colour: { from: 1, to: 2 }, body: { from: "only-from" } }), []);
});
