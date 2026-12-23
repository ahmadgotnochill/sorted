// Filtering and grouping for the timeline page. Pure functions (unit-tested in tests/timeline.test.mjs).
import { TYPE_VALUES } from "./itemTypes.js";
import { isUuid } from "./validation.js";
import { describeWhen } from "./items.js";

/** Reads ?type= and ?course= from the address. Anything unrecognised is ignored (never trusted, never an error). */
export function parseFilters(searchParams, validCourseIds = []) {
  const type = String(searchParams?.type ?? "");
  const course = String(searchParams?.course ?? "");
  return {
    type: TYPE_VALUES.includes(type) ? type : "",
    course: isUuid(course) && validCourseIds.includes(course) ? course : "",
  };
}

/** Address for a filter chip: keeps the other filter, drops empty ones. filterHref("/t", {type:"deadline"}, {course:"x"}) */
export function filterHref(base, current, change) {
  const merged = { ...current, ...change };
  const query = new URLSearchParams();
  if (merged.type) query.set("type", merged.type);
  if (merged.course) query.set("course", merged.course);
  const q = query.toString();
  return q ? `${base}?${q}` : base;
}

/** "YYYY-MM-DD" of a moment in a time zone (default: the viewer's own). This is what decides which day heading a deadline is under. */
export function localDayKey(iso, tz) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const dayNumber = (key) => { const [y, m, d] = key.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

/** "Today, Fri 11 Dec 2026" / "Tomorrow, ..." / "Yesterday, ..." / "Fri 11 Dec 2026" */
export function dayLabel(key, todayKey) {
  const date = describeWhen(key, "");
  const diff = dayNumber(key) - dayNumber(todayKey);
  const relative = { 0: "Today", 1: "Tomorrow", [-1]: "Yesterday" }[diff];
  return relative ? `${relative}, ${date}` : date;
}

const byDue = (a, b) => new Date(a.due_at) - new Date(b.due_at) || a.title.localeCompare(b.title);
const newestFirst = (a, b) => new Date(b.created_at) - new Date(a.created_at) || a.title.localeCompare(b.title);

/**
 * Splits items into the three parts of the timeline:
 *   upcoming: deadlines not yet due, soonest first, grouped by day  -> [{ key, label, items }]
 *   past:     deadlines already due, most recent first
 *   posted:   announcements and study material, newest first (they have no due date, so "when posted" orders them)
 * `events` are the viewer's private events: merged into upcoming by start time (finished ones are left out).
 * `now` and `tz` are injectable so tests are deterministic.
 */
export function buildTimeline(items, { now = new Date(), tz, events = [] } = {}) {
  const deadlines = items.filter((i) => i.type === "deadline" && i.due_at);
  const posted = items.filter((i) => !(i.type === "deadline" && i.due_at)).sort(newestFirst);
  const upcomingItems = deadlines.filter((i) => new Date(i.due_at) >= now).sort(byDue);
  const past = deadlines.filter((i) => new Date(i.due_at) < now).sort((a, b) => byDue(b, a));

  const mine = events
    .filter((e) => new Date(e.ends_at ?? e.starts_at) >= now)
    .map((e) => ({ ...e, type: "private", due_at: e.starts_at }));
  const todayKey = localDayKey(now.toISOString(), tz);
  const upcoming = [];
  for (const item of [...upcomingItems, ...mine].sort(byDue)) {
    const key = localDayKey(item.due_at, tz);
    const last = upcoming[upcoming.length - 1];
    if (last && last.key === key) last.items.push(item);
    else upcoming.push({ key, label: dayLabel(key, todayKey), items: [item] });
  }
  return { upcoming, past, posted };
}
