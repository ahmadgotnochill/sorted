// Validation and date handling for items (deadlines, announcements, study material).
// Pure functions: no database, no Next.js, so they are unit-tested directly (tests/items.test.mjs).
// The server action calls validateItem(); the browser only SUGGESTS, the server decides what is saved.
import { checkName } from "./validation.js";
import { TYPE_VALUES } from "./itemTypes.js";

const MAX_BODY = 5000;
const MAX_URL = 2000;
const MAX_YEARS_AHEAD = 3; // typo guard: "2062" instead of "2026"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/* ---------- Time zones ----------
   A person types "Friday 2:00 pm" meaning THEIR clock. Vercel's servers run on UTC, so the server must be told
   the person's time zone (the browser sends it, e.g. "Asia/Karachi") and convert to one exact moment (UTC). */

export function isValidTimeZone(tz) {
  if (typeof tz !== "string" || tz.length === 0 || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** How many minutes the zone is ahead of UTC at a given moment (Karachi: 300). */
function offsetMinutes(tz, utcMs) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date(utcMs));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asIfUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return (asIfUtc - Math.floor(utcMs / 1000) * 1000) / 60000;
}

/** Wall-clock date + time in a zone -> the exact moment as a Date. Two passes handle daylight-saving changes. */
export function wallTimeToUtc(date, time, tz) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  let guess = naive - offsetMinutes(tz, naive) * 60000;
  guess = naive - offsetMinutes(tz, guess) * 60000;
  return new Date(guess);
}

/** The reverse of wallTimeToUtc: an exact moment -> the date and time on the clock in a zone. Used to prefill the correction form. */
export function isoToWall(iso, tz) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type) => parts.find((p) => p.type === type).value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/* ---------- Dates for display ---------- */

/** "2026-12-11" is a real calendar date (rejects 2026-02-30). */
export function isRealDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? ""));
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

export const isValidTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(time ?? ""));

/** "Fri 11 Dec 2026, 2:00 pm" from a typed date and optional time. Hand-built so it never varies between browsers. */
export function describeWhen(date, time) {
  if (!isRealDate(date)) return "";
  const [y, m, d] = date.split("-").map(Number);
  const day = `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
  if (!isValidTime(time)) return day;
  const [hh, mm] = time.split(":").map(Number);
  return `${day}, ${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "am" : "pm"}`;
}

/* ---------- Links ---------- */

/**
 * Returns a URL object for a safe web link, or null. Only http and https are allowed: a link such as
 * javascript:alert(1) would run code when clicked, so it must never reach an href. Used both when saving
 * and again when displaying (defence in depth).
 */
export function safeUrl(input) {
  const raw = String(input ?? "").trim();
  if (!raw || raw.length > MAX_URL) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`; // people paste "drive.google.com/..." without https://
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url;
  } catch {
    return null;
  }
}

/* ---------- The one validation function for a new item ---------- */

/**
 * raw: { type, title, body, url, date, time, tz } (all strings straight from the form).
 * Returns { value } with the fields ready for the database, or { errors } keyed by field name.
 */
export function validateItem(raw, now = new Date()) {
  const errors = {};

  const type = String(raw.type ?? "");
  if (!TYPE_VALUES.includes(type)) errors.type = "Choose what kind of item this is.";

  const title = checkName(raw.title, "Title", 2, 150);
  if (title.error) errors.title = title.error;

  const body = String(raw.body ?? "").replace(/\r\n?/g, "\n").trim();
  if (body.length > MAX_BODY) errors.body = `That is too long. Keep it under ${MAX_BODY} characters.`;

  let url = null;
  if (type === "material") {
    const typed = String(raw.url ?? "").trim();
    if (typed) {
      const parsed = safeUrl(typed);
      if (parsed) url = parsed.href;
      else errors.url = "Enter a web link, like https://drive.google.com/...";
    } else if (!body) {
      errors.url = "Add a link, or write a note below.";
    }
  }

  let dueAt = null;
  let dueHasTime = true;
  if (type === "deadline") {
    const date = String(raw.date ?? "").trim();
    const time = String(raw.time ?? "").trim();
    if (!date) errors.date = "Choose the due date.";
    else if (!isRealDate(date)) errors.date = "That date doesn't exist. Check the day and month.";
    else if (time && !isValidTime(time)) errors.time = "Enter the time like 14:30.";
    else if (!isValidTimeZone(raw.tz)) errors.date = "We couldn't read your device's time zone. Reload the page and try again.";
    else {
      const when = wallTimeToUtc(date, time || "23:59", raw.tz); // no time given: end of that day
      const latest = new Date(now);
      latest.setUTCFullYear(latest.getUTCFullYear() + MAX_YEARS_AHEAD);
      if (when.getUTCFullYear() < 2000 || when > latest) errors.date = `That date is more than ${MAX_YEARS_AHEAD} years away. Check the year.`;
      else {
        dueAt = when.toISOString();
        dueHasTime = Boolean(time);
      }
    }
  }

  if (Object.keys(errors).length) return { errors };
  return { value: { type, title: title.value, body: body || null, url, dueAt, dueHasTime } };
}
