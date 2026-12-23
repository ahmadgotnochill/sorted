import test from "node:test";
import assert from "node:assert/strict";
import { parseFilters, filterHref, localDayKey, dayLabel, buildTimeline } from "../src/lib/timeline.js";

const COURSE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OTHER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

test("filters are read from the address and junk is ignored", () => {
  assert.deepEqual(parseFilters({ type: "deadline", course: COURSE }, [COURSE]), { type: "deadline", course: COURSE });
  assert.deepEqual(parseFilters({ type: "exam", course: "nope" }, [COURSE]), { type: "", course: "" });
  assert.deepEqual(parseFilters({ course: OTHER }, [COURSE]), { type: "", course: "" }, "a course that is not in this class is dropped");
  assert.deepEqual(parseFilters(undefined, []), { type: "", course: "" });
});

test("filter chip addresses keep the other filter and drop empty ones", () => {
  assert.equal(filterHref("/t", {}, {}), "/t");
  assert.equal(filterHref("/t", { type: "deadline", course: "" }, { course: COURSE }), `/t?type=deadline&course=${COURSE}`);
  assert.equal(filterHref("/t", { type: "deadline", course: COURSE }, { type: "" }), `/t?course=${COURSE}`);
  assert.equal(filterHref("/t", { type: "deadline", course: COURSE }, { type: "", course: "" }), "/t");
});

test("the day a deadline falls on depends on the viewer's time zone", () => {
  // 2 am on Saturday in Karachi is still Friday 21:00 in UTC
  assert.equal(localDayKey("2026-12-11T21:00:00Z", "Asia/Karachi"), "2026-12-12");
  assert.equal(localDayKey("2026-12-11T21:00:00Z", "UTC"), "2026-12-11");
  assert.equal(localDayKey("2026-12-11T18:59:00Z", "Asia/Karachi"), "2026-12-11"); // 23:59 date-only deadline stays on its day
});

test("day labels", () => {
  assert.equal(dayLabel("2026-12-05", "2026-12-05"), "Today, Sat 5 Dec 2026");
  assert.equal(dayLabel("2026-12-06", "2026-12-05"), "Tomorrow, Sun 6 Dec 2026");
  assert.equal(dayLabel("2026-12-04", "2026-12-05"), "Yesterday, Fri 4 Dec 2026");
  assert.equal(dayLabel("2026-12-11", "2026-12-05"), "Fri 11 Dec 2026");
  assert.equal(dayLabel("2027-01-02", "2026-12-31"), "Sat 2 Jan 2027", "across the year boundary");
});

const dl = (id, due, title = id) => ({ id, type: "deadline", due_at: due, title, created_at: "2026-11-01T00:00:00Z" });
const note = (id, created, type = "announcement") => ({ id, type, due_at: null, title: id, created_at: created });

test("the timeline splits deadlines into upcoming (by day, soonest first) and past (latest first)", () => {
  const now = new Date("2026-12-05T05:00:00Z"); // Sat 5 Dec, 10:00 in Karachi
  const items = [
    dl("c", "2026-12-11T09:00:00Z"), dl("a", "2026-12-05T18:59:00Z"), dl("b", "2026-12-05T10:00:00Z"),
    dl("old1", "2026-12-01T09:00:00Z"), dl("old2", "2026-12-04T09:00:00Z"),
  ];
  const t = buildTimeline(items, { now, tz: "Asia/Karachi" });
  assert.deepEqual(t.upcoming.map((d) => d.key), ["2026-12-05", "2026-12-11"]);
  assert.deepEqual(t.upcoming[0].items.map((i) => i.id), ["b", "a"], "same day ordered by time");
  assert.equal(t.upcoming[0].label, "Today, Sat 5 Dec 2026");
  assert.deepEqual(t.past.map((i) => i.id), ["old2", "old1"]);
});

test("a deadline due right now is still upcoming; one second later it is past", () => {
  const due = "2026-12-05T05:00:00Z";
  assert.equal(buildTimeline([dl("x", due)], { now: new Date(due), tz: "UTC" }).upcoming.length, 1);
  assert.equal(buildTimeline([dl("x", due)], { now: new Date("2026-12-05T05:00:01Z"), tz: "UTC" }).past.length, 1);
});

test("announcements and study material are listed newest first, apart from deadlines", () => {
  const items = [note("n1", "2026-12-01T00:00:00Z"), note("m1", "2026-12-03T00:00:00Z", "material"), note("n2", "2026-12-02T00:00:00Z"), dl("d", "2026-12-20T00:00:00Z")];
  const t = buildTimeline(items, { now: new Date("2026-12-05T00:00:00Z"), tz: "UTC" });
  assert.deepEqual(t.posted.map((i) => i.id), ["m1", "n2", "n1"]);
  assert.equal(t.upcoming.length, 1);
});

test("an empty class gives an empty timeline", () => {
  assert.deepEqual(buildTimeline([], { now: new Date(), tz: "UTC" }), { upcoming: [], past: [], posted: [] });
});
