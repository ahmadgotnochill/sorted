import test from "node:test";
import assert from "node:assert/strict";
import { stripChatPrefixes, findUrl, detectDates, suggestType, suggestTitle, analyseMessage } from "../src/lib/messageParse.js";

// A fixed "now": Saturday 5 December 2026, 10:00 (local time of whoever runs the test).
const NOW = new Date(2026, 11, 5, 10, 0);

test("WhatsApp prefixes are removed, message text is kept", () => {
  assert.equal(stripChatPrefixes("[05/12/2026, 3:05:12 PM] Ali: Quiz on Monday"), "Quiz on Monday");
  assert.equal(stripChatPrefixes("05/12/2026, 15:05 - Sara Khan: Quiz on Monday"), "Quiz on Monday");
  assert.equal(stripChatPrefixes("5/12/26, 3:05\u202fpm - Ali: hello"), "hello"); // newer exports use a narrow no-break space
  assert.equal(stripChatPrefixes("\u200e[05/12/2026, 3:05 PM] Ali: hi"), "hi"); // invisible mark in front
  assert.equal(stripChatPrefixes("Quiz on Monday\nBring a calculator"), "Quiz on Monday\nBring a calculator"); // nothing to strip
});

test("the time a message was SENT is not mistaken for a deadline", () => {
  const found = detectDates(stripChatPrefixes("[05/12/2026, 3:05 PM] Ali: Quiz on Monday"), NOW);
  assert.equal(found.length, 1);
  assert.equal(found[0].date, "2026-12-07");
});

test("a weekday means the NEXT one, with its time", () => {
  assert.deepEqual(detectDates("Quiz 3 on Friday at 2pm in Room 4", NOW).map(({ date, time }) => ({ date, time })), [{ date: "2026-12-11", time: "14:00" }]);
});

test("dd/mm/yyyy is read the Pakistani way (10 December, not 12 October)", () => {
  assert.equal(detectDates("Assignment due 10/12/2026", NOW)[0].date, "2026-12-10");
});

test("a time written after the date is joined to it", () => {
  const [d] = detectDates("Assignment due 10/12/2026 by 11:59 pm", NOW);
  assert.deepEqual({ date: d.date, time: d.time }, { date: "2026-12-10", time: "23:59" });
});

test("no time in the message means time is null, never invented", () => {
  assert.equal(detectDates("Deadline extended to 7th Dec", NOW)[0].time, null);
  assert.equal(detectDates("Submit by tomorrow", NOW)[0].date, "2026-12-06");
});

test("several dates are all returned, in order", () => {
  const found = detectDates("Midterm 15th December, 9 am. Viva on 20 Dec", NOW);
  assert.deepEqual(found.map((d) => d.date), ["2026-12-15", "2026-12-20"]);
  assert.equal(found[0].time, "09:00");
});

test("no suggestion when there is no date, or only a lone time", () => {
  assert.deepEqual(detectDates("Sec A, Room 204, 3rd floor", NOW), []);
  assert.deepEqual(detectDates("Please be there at 2pm", NOW), []);
  assert.deepEqual(detectDates("", NOW), []);
  assert.deepEqual(detectDates(undefined, NOW), []);
});

test("links are found and trailing punctuation is dropped", () => {
  assert.equal(findUrl("Slides: https://drive.google.com/file/d/abc123/view."), "https://drive.google.com/file/d/abc123/view");
  assert.equal(findUrl("(see https://example.com/a?b=1)"), "https://example.com/a?b=1");
  assert.equal(findUrl("no link here"), "");
});

test("type suggestion", () => {
  assert.equal(suggestType({ text: "Quiz on Friday", hasDate: true, hasUrl: false }), "deadline");
  assert.equal(suggestType({ text: "Class cancelled on Friday", hasDate: true, hasUrl: false }), "announcement");
  assert.equal(suggestType({ text: "Notes https://x.com", hasDate: false, hasUrl: true }), "material");
  assert.equal(suggestType({ text: "Room changed to B2", hasDate: false, hasUrl: false }), "announcement");
});

test("title skips greetings and is capped at 100 characters", () => {
  assert.equal(suggestTitle("Assalam o Alaikum everyone,\nQuiz 3 on Friday\nBring a calculator"), "Quiz 3 on Friday");
  assert.equal(suggestTitle(""), "");
  const long = suggestTitle("word ".repeat(60));
  assert.ok(long.length <= 101 && long.endsWith("…"));
});

test("analyseMessage puts it all together", () => {
  const a = analyseMessage("[05/12/2026, 3:05 PM] Ali: Quiz 3 on Friday at 2pm\nSyllabus: https://example.com/q3", NOW);
  assert.equal(a.type, "deadline");
  assert.equal(a.title, "Quiz 3 on Friday at 2pm");
  assert.equal(a.url, "https://example.com/q3");
  assert.equal(a.dates[0].date, "2026-12-11");
  assert.ok(!a.cleaned.includes("3:05"));
});
