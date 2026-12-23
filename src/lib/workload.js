// Week grouping and heavy-week rules for the Workload view. Pure functions (unit-tested in tests/workload.test.mjs).
//
// Weeks run Monday to Sunday. A "week key" is its Monday as "YYYY-MM-DD".
// A deadline belongs to the week of its date ON THE VIEWER'S CLOCK (same rule as the timeline).
import { localDayKey } from "./timeline.js";
import { trustState } from "./trust.js";

export const HEAVY_AT = 3;   // this many deadlines (or more) in one week makes it heavy
export const MIN_WEEKS = 16; // the database has no semester dates, so the strip is at least one semester long
export const MAX_WEEKS = 52; // and never longer than a year, however far away a deadline is
export const WEEKS_BACK = 26; // how much of the past is shown, at most
export const WEEKS_AHEAD = 8; // how much of the future is always shown

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Calendar arithmetic is done in UTC on purpose: these are plain dates, so daylight saving must not move them.
const toDate = (key) => { const [y, m, d] = key.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const addDays = (key, n) => new Date(toDate(key).getTime() + n * 86400000).toISOString().slice(0, 10);
const weeksBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / (7 * 86400000));

/** The Monday of the week a date is in. getUTCDay(): Sunday is 0, so Sunday goes BACK six days. */
export const weekKey = (dayKey) => addDays(dayKey, -((toDate(dayKey).getUTCDay() + 6) % 7));

/** "7 Dec" */
export const shortDate = (key) => `${toDate(key).getUTCDate()} ${MONTHS[toDate(key).getUTCMonth()]}`;

/** "7 to 13 Dec 2026", "30 Nov to 6 Dec 2026", "28 Dec 2026 to 3 Jan 2027" */
export function weekRange(monday) {
  const sunday = addDays(monday, 6);
  const [y1, m1] = monday.split("-");
  const [y2, m2] = sunday.split("-");
  if (y1 !== y2) return `${shortDate(monday)} ${y1} to ${shortDate(sunday)} ${y2}`;
  const start = m1 === m2 ? String(toDate(monday).getUTCDate()) : shortDate(monday);
  return `${start} to ${shortDate(sunday)} ${y2}`;
}

/** 0 = empty, 1 = light, 2 = busy, 3 = heavy */
export const heatLevel = (count) => (count >= HEAVY_AT ? 3 : Math.min(count, 2));

/** [{ id, name, items }] in course-name order, each course's items soonest first. */
function groupByCourse(items) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.course_id)) groups.set(item.course_id, { id: item.course_id, name: item.courses?.name ?? "Unknown course", items: [] });
    groups.get(item.course_id).items.push(item);
  }
  for (const g of groups.values()) g.items.sort((a, b) => new Date(a.due_at) - new Date(b.due_at) || a.title.localeCompare(b.title));
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Which Mondays the strip runs between.
 * Start: the earliest of this week, the first deadline and the day the class space was created,
 *        but never more than WEEKS_BACK ago (so one mistyped year can't fill the strip with empty past weeks).
 * End:   the last deadline, but always at least WEEKS_AHEAD after this week and MIN_WEEKS after the start.
 * Never longer than MAX_WEEKS.
 */
function stripRange(currentKey, deadlineKeys, classStartKey) {
  const floor = addDays(currentKey, -WEEKS_BACK * 7);
  const starts = [currentKey, ...deadlineKeys.filter((key) => key >= floor)];
  if (classStartKey) starts.push(classStartKey > floor ? classStartKey : floor);
  const first = starts.sort()[0];

  const ends = [...deadlineKeys, addDays(currentKey, WEEKS_AHEAD * 7), addDays(first, (MIN_WEEKS - 1) * 7)];
  const latest = ends.sort().at(-1);
  const limit = addDays(first, (MAX_WEEKS - 1) * 7);
  return { first, last: latest > limit ? limit : latest };
}

/**
 * items: rows from the items query. Anything that is not a dated deadline is ignored.
 * Returns { weeks, currentKey, total, outside, nextHeavy }. `now` and `tz` are injectable so tests are deterministic.
 */
export function buildWorkload(items, { now = new Date(), tz, classStart } = {}) {
  const currentKey = weekKey(localDayKey(now.toISOString(), tz));

  const byWeek = new Map();
  let total = 0;
  for (const item of items) {
    if (item.type !== "deadline" || !item.due_at) continue;
    const key = weekKey(localDayKey(item.due_at, tz));
    if (!byWeek.has(key)) byWeek.set(key, []);
    byWeek.get(key).push(item);
    total += 1;
  }

  const classStartKey = classStart ? weekKey(localDayKey(classStart, tz)) : null;
  const { first, last } = stripRange(currentKey, [...byWeek.keys()], classStartKey);

  const weeks = [];
  for (let key = first; key <= last; key = addDays(key, 7)) {
    const inWeek = byWeek.get(key) ?? [];
    weeks.push({
      key,
      count: inWeek.length,
      unconfirmed: inWeek.filter((i) => trustState(i, null).unconfirmed).length,
      level: heatLevel(inWeek.length),
      heavy: inWeek.length >= HEAVY_AT,
      isCurrent: key === currentKey,
      isPast: key < currentKey,
      courses: groupByCourse(inWeek),
    });
  }

  const shown = weeks.reduce((n, w) => n + w.count, 0);
  const nextHeavy = weeks.find((w) => w.heavy && !w.isPast) ?? null;
  return { weeks, currentKey, total, outside: total - shown, nextHeavy };
}

/** The one-sentence answer to "when is it going to be bad?" shown above the strip. */
export function headline({ total, nextHeavy, currentKey }) {
  if (total === 0) return "No deadlines yet. Add one and its week will fill in.";
  if (!nextHeavy) return `No heavy weeks ahead. A week counts as heavy at ${HEAVY_AT} deadlines.`;
  const n = `${nextHeavy.count} deadlines`;
  const away = weeksBetween(currentKey, nextHeavy.key);
  if (away === 0) return `This is a heavy week: ${n}.`;
  if (away === 1) return `Next week is heavy: ${n}.`;
  return `The next heavy week is in ${away} weeks, ${weekRange(nextHeavy.key)}: ${n}.`;
}
