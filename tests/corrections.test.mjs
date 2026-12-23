import test from "node:test";
import assert from "node:assert/strict";
import { parseRevision, checkNote, confirmOutcome, correctOutcome } from "../src/lib/corrections.js";
import { isoToWall, wallTimeToUtc } from "../src/lib/items.js";

test("revision numbers must be whole numbers from 1", () => {
  assert.equal(parseRevision("3"), 3);
  assert.equal(parseRevision(" 12 "), 12);
  for (const bad of ["0", "-1", "1.5", "abc", "", "1e3", "9999999999", undefined, null]) assert.equal(parseRevision(bad), null, String(bad));
});

test("the 'what changed' note is optional, cleaned, and limited", () => {
  assert.deepEqual(checkNote(""), { value: null });
  assert.deepEqual(checkNote(undefined), { value: null });
  assert.deepEqual(checkNote("  Prof   moved it  "), { value: "Prof moved it" });
  assert.ok(checkNote("x".repeat(201)).error);
  assert.equal(checkNote("x".repeat(200)).value.length, 200);
});

test("every confirm result maps to a message, and unknown results fail safely", () => {
  assert.deepEqual(confirmOutcome({ status: "ok" }), { ok: true });
  assert.match(confirmOutcome({ status: "own_item" }).error, /classmate needs to confirm/);
  assert.match(confirmOutcome({ status: "stale" }).error, /corrected/);
  assert.match(confirmOutcome({ status: "not_found" }).error, /no longer exists/);
  assert.match(confirmOutcome(null).error, /went wrong/);
  assert.match(confirmOutcome({ status: "surprise" }).error, /went wrong/);
});

test("every correct result maps to a message", () => {
  assert.deepEqual(correctOutcome({ status: "ok", revision: 2 }), { ok: true });
  assert.match(correctOutcome({ status: "stale" }).formError, /Reload/);
  assert.match(correctOutcome({ status: "no_change" }).formError, /haven't changed/);
  assert.match(correctOutcome({ status: "not_found" }).formError, /no longer exists/);
  assert.match(correctOutcome(undefined).formError, /went wrong/);
});

test("a stored moment converts back to the clock time it was typed as (round trip)", () => {
  assert.deepEqual(isoToWall("2026-12-11T09:00:00.000Z", "Asia/Karachi"), { date: "2026-12-11", time: "14:00" });
  assert.deepEqual(isoToWall("2026-12-11T18:59:00.000Z", "Asia/Karachi"), { date: "2026-12-11", time: "23:59" });
  assert.deepEqual(isoToWall("2026-12-11T19:00:00.000Z", "America/New_York"), { date: "2026-12-11", time: "14:00" });
  assert.deepEqual(isoToWall("2026-12-11T00:05:00.000Z", "UTC"), { date: "2026-12-11", time: "00:05" }, "midnight hour is 00, not 24");
  for (const tz of ["Asia/Karachi", "America/New_York", "Europe/London", "UTC"]) {
    const { date, time } = isoToWall("2026-07-04T12:34:00.000Z", tz);
    assert.equal(wallTimeToUtc(date, time, tz).toISOString(), "2026-07-04T12:34:00.000Z", tz);
  }
});
