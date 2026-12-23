import test from "node:test";
import assert from "node:assert/strict";
import { weekKey, weekRange, addDays, heatLevel, buildWorkload, headline, HEAVY_AT, MIN_WEEKS, MAX_WEEKS, WEEKS_AHEAD } from "../src/lib/workload.js";

const NOW = new Date("2026-12-09T07:00:00Z"); // Wed 9 Dec 2026, 12:00 in Karachi. Its week starts Mon 7 Dec
const TZ = "Asia/Karachi";

let n = 0;
const dl = (due, extra = {}) => ({
  id: `i${++n}`, type: "deadline", title: `t${n}`, due_at: due, course_id: "a", courses: { name: "Algorithms" },
  created_by: "poster", item_confirmations: [], ...extra,
});
const build = (items, options = {}) => buildWorkload(items, { now: NOW, tz: TZ, ...options });
const week = (result, key) => result.weeks.find((w) => w.key === key);

test("weeks start on Monday, and Sunday belongs to the week before", () => {
  assert.equal(weekKey("2026-12-07"), "2026-12-07"); // Monday
  assert.equal(weekKey("2026-12-13"), "2026-12-07"); // Sunday
  assert.equal(weekKey("2026-12-14"), "2026-12-14");
  assert.equal(weekKey("2027-01-01"), "2026-12-28", "across the new year");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29", "leap year");
});

test("week ranges read correctly across months and years", () => {
  assert.equal(weekRange("2026-12-07"), "7 to 13 Dec 2026");
  assert.equal(weekRange("2026-11-30"), "30 Nov to 6 Dec 2026");
  assert.equal(weekRange("2026-12-28"), "28 Dec 2026 to 3 Jan 2027");
});

test("a deadline's week is decided by the viewer's clock", () => {
  const items = [dl("2026-12-13T20:00:00Z")]; // Mon 14 Dec 01:00 in Karachi, but still Sun 13 Dec in UTC
  assert.equal(week(build(items), "2026-12-14").count, 1);
  assert.equal(week(build(items, { tz: "UTC" }), "2026-12-07").count, 1);
});

test(`a week is heavy at ${HEAVY_AT} deadlines, counted across all courses`, () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(heatLevel), [0, 1, 2, 3, 3]);
  const r = build([
    dl("2026-12-15T09:00:00Z"), dl("2026-12-16T09:00:00Z"),
    dl("2026-12-22T09:00:00Z"), dl("2026-12-23T09:00:00Z", { course_id: "b" }), dl("2026-12-24T09:00:00Z", { course_id: "c" }),
  ]);
  assert.equal(week(r, "2026-12-14").heavy, false);
  assert.equal(week(r, "2026-12-21").heavy, true);
  assert.equal(r.nextHeavy.key, "2026-12-21");
});

test("items are grouped by course (by name), soonest first", () => {
  const net = { course_id: "n", courses: { name: "Networks" } };
  const r = build([
    dl("2026-12-11T09:00:00Z", { ...net, title: "quiz" }),
    dl("2026-12-12T09:00:00Z", { title: "later" }),
    dl("2026-12-10T09:00:00Z", { title: "sooner" }),
  ]);
  const { courses } = week(r, "2026-12-07");
  assert.deepEqual(courses.map((c) => c.name), ["Algorithms", "Networks"]);
  assert.deepEqual(courses[0].items.map((i) => i.title), ["sooner", "later"]);
});

test("unconfirmed items are counted, and the author's own confirmation does not count", () => {
  const r = build([
    dl("2026-12-10T09:00:00Z"),
    dl("2026-12-10T09:00:00Z", { item_confirmations: [{ user_id: "friend" }] }),
    dl("2026-12-10T09:00:00Z", { item_confirmations: [{ user_id: "poster" }] }),
  ]);
  assert.equal(week(r, "2026-12-07").unconfirmed, 2);
});

test("the current week is marked and earlier weeks are past", () => {
  const r = build([dl("2026-11-24T09:00:00Z"), dl("2026-12-07T01:00:00Z")]);
  assert.equal(r.currentKey, "2026-12-07");
  assert.deepEqual(r.weeks.filter((w) => w.isCurrent).map((w) => w.key), ["2026-12-07"]);
  assert.equal(week(r, "2026-11-23").isPast, true);
  assert.equal(week(r, "2026-12-07").isPast, false, "a deadline already passed this week does not make the week past");
});

test("a heavy week in the past is not announced as coming", () => {
  const r = build([1, 2, 3].map(() => dl("2026-11-24T09:00:00Z")));
  assert.equal(week(r, "2026-11-23").heavy, true);
  assert.equal(r.nextHeavy, null);
  assert.match(headline(r), /No heavy weeks ahead/);
});

test("empty weeks in the middle are kept, with no gaps", () => {
  const r = build([dl("2026-12-10T09:00:00Z"), dl("2027-05-05T09:00:00Z")]);
  r.weeks.slice(1).forEach((w, i) => assert.equal(w.key, addDays(r.weeks[i].key, 7)));
  assert.equal(week(r, "2027-01-04").count, 0);
  assert.deepEqual(week(r, "2027-01-04").courses, []);
});

test("a class with no deadlines still gets a full semester of empty weeks", () => {
  const r = build([]);
  assert.equal(r.weeks.length, MIN_WEEKS);
  assert.equal(r.total, 0);
  assert.equal(r.weeks[0].key, r.currentKey);
  assert.match(headline(r), /No deadlines yet/);
});

test("the strip starts when the class space was created; non-deadlines are ignored", () => {
  const r = build([{ type: "announcement", due_at: null }], { classStart: "2026-10-01T00:00:00Z" });
  assert.equal(r.weeks[0].key, "2026-09-28");
  assert.equal(r.total, 0);
});

test("a far-away deadline cannot stretch the strip beyond a year; it is reported instead", () => {
  const r = build([dl("2029-03-01T09:00:00Z"), dl("2024-01-10T09:00:00Z"), dl("2026-12-10T09:00:00Z")]);
  assert.equal(r.weeks.length, MAX_WEEKS);
  assert.ok(week(r, r.currentKey), "this week is always on the strip");
  assert.equal(r.outside, 2);
  assert.equal(r.total, 3);
});

test("the headline says how far away the next heavy week is", () => {
  const heavyOn = (due) => headline(build([1, 2, 3].map(() => dl(due))));
  assert.equal(heavyOn("2026-12-10T09:00:00Z"), "This is a heavy week: 3 deadlines.");
  assert.equal(heavyOn("2026-12-15T09:00:00Z"), "Next week is heavy: 3 deadlines.");
  assert.equal(heavyOn("2026-12-29T09:00:00Z"), "The next heavy week is in 3 weeks, 28 Dec 2026 to 3 Jan 2027: 3 deadlines.");
});

test("an old deadline does not push the future off the strip", () => {
  const r = build([dl("2025-12-20T09:00:00Z")], { classStart: "2026-12-20T00:00:00Z" });
  assert.equal(r.weeks[0].key, "2026-12-07", "the strip starts this week, not months ago");
  assert.equal(r.weeks.length, MIN_WEEKS);
  assert.equal(r.outside, 1);
});

test("there are always weeks ahead, even late in a semester with nothing left due", () => {
  const r = build([dl("2026-09-10T09:00:00Z")], { classStart: "2026-09-01T00:00:00Z" });
  assert.equal(r.weeks.at(-1).key, addDays(r.currentKey, WEEKS_AHEAD * 7));
});
