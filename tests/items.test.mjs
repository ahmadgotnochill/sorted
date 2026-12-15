import test from "node:test";
import assert from "node:assert/strict";
import { isValidTimeZone, wallTimeToUtc, isRealDate, isValidTime, describeWhen, safeUrl, validateItem } from "../src/lib/items.js";

const NOW = new Date("2026-12-05T05:00:00Z");
const base = { type: "deadline", title: "Quiz 3", body: "", url: "", date: "2026-12-11", time: "14:00", tz: "Asia/Karachi" };

test("wall-clock time converts to the right UTC moment", () => {
  assert.equal(wallTimeToUtc("2026-12-11", "14:00", "Asia/Karachi").toISOString(), "2026-12-11T09:00:00.000Z"); // UTC+5
  assert.equal(wallTimeToUtc("2026-12-11", "14:00", "UTC").toISOString(), "2026-12-11T14:00:00.000Z");
  assert.equal(wallTimeToUtc("2026-12-11", "14:00", "America/New_York").toISOString(), "2026-12-11T19:00:00.000Z"); // winter UTC-5
  assert.equal(wallTimeToUtc("2026-07-11", "14:00", "America/New_York").toISOString(), "2026-07-11T18:00:00.000Z"); // summer UTC-4
  assert.equal(wallTimeToUtc("2026-07-11", "00:30", "Europe/London").toISOString(), "2026-07-10T23:30:00.000Z"); // crosses midnight
});

test("time zone names are checked", () => {
  assert.ok(isValidTimeZone("Asia/Karachi"));
  assert.ok(!isValidTimeZone("Mars/Base"));
  assert.ok(!isValidTimeZone(""));
  assert.ok(!isValidTimeZone(undefined));
  assert.ok(!isValidTimeZone("x".repeat(100)));
});

test("date and time shape checks", () => {
  assert.ok(isRealDate("2026-12-11"));
  assert.ok(!isRealDate("2026-02-30"));
  assert.ok(!isRealDate("11/12/2026"));
  assert.ok(isValidTime("00:00") && isValidTime("23:59"));
  assert.ok(!isValidTime("24:00") && !isValidTime("9:5") && !isValidTime("12:60"));
});

test("describeWhen reads back in words", () => {
  assert.equal(describeWhen("2026-12-11", "14:00"), "Fri 11 Dec 2026, 2:00 pm");
  assert.equal(describeWhen("2026-12-11", "00:05"), "Fri 11 Dec 2026, 12:05 am");
  assert.equal(describeWhen("2026-12-11", ""), "Fri 11 Dec 2026");
  assert.equal(describeWhen("nope", "14:00"), "");
});

test("only http(s) links are accepted (no javascript: links)", () => {
  assert.equal(safeUrl("https://drive.google.com/a").href, "https://drive.google.com/a");
  assert.equal(safeUrl("drive.google.com/a").href, "https://drive.google.com/a");
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("data:text/html,<script>1</script>"), null);
  assert.equal(safeUrl("ftp://example.com/x"), null);
  assert.equal(safeUrl("https://localhost"), null);
  assert.equal(safeUrl("https://" + "a".repeat(2000) + ".com"), null);
  assert.equal(safeUrl(""), null);
});

test("a valid deadline is converted to UTC and flagged as having a time", () => {
  const { value, errors } = validateItem(base, NOW);
  assert.equal(errors, undefined);
  assert.deepEqual(value, { type: "deadline", title: "Quiz 3", body: null, url: null, dueAt: "2026-12-11T09:00:00.000Z", dueHasTime: true });
});

test("a deadline without a time is end of that day and flagged as date-only", () => {
  const { value } = validateItem({ ...base, time: "" }, NOW);
  assert.equal(value.dueAt, "2026-12-11T18:59:00.000Z"); // 23:59 in Karachi
  assert.equal(value.dueHasTime, false);
});

test("deadline errors: missing, impossible, odd time, far future, bad zone", () => {
  assert.ok(validateItem({ ...base, date: "" }, NOW).errors.date);
  assert.ok(validateItem({ ...base, date: "2026-02-30" }, NOW).errors.date);
  assert.ok(validateItem({ ...base, time: "25:00" }, NOW).errors.time);
  assert.match(validateItem({ ...base, date: "2062-12-11" }, NOW).errors.date, /years away/);
  assert.ok(validateItem({ ...base, tz: "Mars/Base" }, NOW).errors.date);
  assert.ok(validateItem({ ...base, tz: "" }, NOW).errors.date);
});

test("announcements need no date, and any date or link sent with them is ignored", () => {
  const { value } = validateItem({ ...base, type: "announcement", title: "Room changed", body: "Now in B2", date: "2026-12-11", url: "https://x.com" }, NOW);
  assert.equal(value.dueAt, null);
  assert.equal(value.url, null);
  assert.equal(value.body, "Now in B2");
});

test("study material needs a link or a note", () => {
  const m = { ...base, type: "material", title: "Week 5 slides", date: "", time: "" };
  assert.ok(validateItem({ ...m }, NOW).errors.url);
  assert.equal(validateItem({ ...m, url: "drive.google.com/x" }, NOW).value.url, "https://drive.google.com/x");
  assert.equal(validateItem({ ...m, body: "Read chapter 4" }, NOW).value.body, "Read chapter 4");
  assert.ok(validateItem({ ...m, url: "javascript:alert(1)" }, NOW).errors.url);
});

test("type, title and body limits", () => {
  assert.ok(validateItem({ ...base, type: "exam" }, NOW).errors.type);
  assert.ok(validateItem({ ...base, title: "a" }, NOW).errors.title);
  assert.ok(validateItem({ ...base, title: "x".repeat(151) }, NOW).errors.title);
  assert.ok(validateItem({ ...base, body: "x".repeat(5001) }, NOW).errors.body);
  assert.equal(validateItem({ ...base, body: "line1\r\nline2  " }, NOW).value.body, "line1\nline2");
  assert.deepEqual(Object.keys(validateItem({}, NOW).errors).sort(), ["title", "type"]);
});
