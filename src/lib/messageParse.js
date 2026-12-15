// Reads a pasted class message and SUGGESTS a date, link, type and title.
// Everything here is a suggestion: the person confirms or edits before anything is saved.
// Pure functions (no Next.js, no database) so they can be unit-tested on their own.
//
// We use chrono's British-English parser (en.GB) on purpose: it reads 10/12/2026 as 10 December.
// The default US parser would read it as 12 October, a wrong deadline for Pakistani classmates.
import { GB as chrono } from "chrono-node/en";

const pad = (n) => String(n).padStart(2, "0");

/**
 * WhatsApp exports put "[05/12/2026, 3:05 PM] Ali: " or "05/12/2026, 15:05 - Ali: " in front of every message.
 * Without this step, the time the message was SENT would be detected as a deadline.
 */
const CHAT_PREFIX =
  /^[ \t]*\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}[:.]\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\]?\s*(?:-\s*)?[^:\n]{1,40}:\s*/gim;

export function stripChatPrefixes(text) {
  return String(text ?? "")
    .replace(/[\u200e\u200f]/g, "") // invisible left-to-right marks WhatsApp inserts
    .replace(CHAT_PREFIX, "");
}

/** First web link in the text, without trailing punctuation such as ")" or ".". Returns "" if none. */
export function findUrl(text) {
  const match = String(text ?? "").match(/https?:\/\/[^\s<>"']+/i);
  return match ? match[0].replace(/[).,;:!?\]]+$/, "") : "";
}

/**
 * Finds dates in a message. Returns [{ date: "2026-12-11", time: "14:00" | null, matched: "on Friday at 2pm" }].
 * "time" is null when the message gives no time, so the app never invents one.
 * `now` is injectable so tests are deterministic. "Friday" means the NEXT Friday (forwardDate).
 */
export function detectDates(text, now = new Date()) {
  const results = chrono.parse(String(text ?? ""), { instant: now }, { forwardDate: true });
  const found = [];
  let lastEnd = -1; // end position of the last accepted date in the text, used to attach a nearby time to it

  for (const r of results) {
    const hasDay = r.start.isCertain("day") || r.start.isCertain("weekday") || r.start.isCertain("month");
    const hasTime = r.start.isCertain("hour");
    const time = hasTime ? `${pad(r.start.get("hour"))}:${pad(r.start.get("minute") ?? 0)}` : null;

    if (!hasDay) {
      // chrono splits "10/12/2026 by 11:59 pm" into a date and a lone time. Glue a lone time onto the date just before it.
      const prev = found[found.length - 1];
      if (hasTime && prev && prev.time === null && r.index - lastEnd <= 12) prev.time = time;
      continue; // a lone time with no date ("be there at 2pm") is not a suggestion: we would be guessing the day
    }
    found.push({
      date: `${r.start.get("year")}-${pad(r.start.get("month"))}-${pad(r.start.get("day"))}`,
      time,
      matched: r.text,
    });
    lastEnd = r.index + r.text.length;
  }

  // The same moment mentioned twice is shown once.
  return found.filter((d, i) => found.findIndex((o) => o.date === d.date && o.time === d.time) === i);
}

const DEADLINE_WORDS = /\b(quiz|assignment|deadline|due|submit|submission|submitted|exam|midterm|mid-term|final|viva|test|presentation|lab report|project)\b/i;

/** Guesses the item type. Only a suggestion: the person can change it. */
export function suggestType({ text, hasDate, hasUrl }) {
  if (hasDate && DEADLINE_WORDS.test(text)) return "deadline";
  if (hasUrl && !hasDate) return "material";
  return "announcement";
}

const GREETING = /^(assalam\S*|salam|aoa|hi|hello|hey|dear\b.*|good (morning|evening|afternoon))\b[^.!?\n]{0,40}[,.!]?$/i;

/** Takes the first meaningful line as a title (skips greetings like "Assalam o Alaikum everyone"), max 100 characters. */
export function suggestTitle(text) {
  const lines = String(text ?? "").split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const line = lines.find((l) => !GREETING.test(l)) ?? lines[0] ?? "";
  if (line.length <= 100) return line;
  const cut = line.slice(0, 100);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 60))}…`;
}

/** Everything the form needs from one pasted message. */
export function analyseMessage(text, now = new Date()) {
  const cleaned = stripChatPrefixes(text).trim();
  const dates = detectDates(cleaned, now);
  const url = findUrl(cleaned);
  return {
    cleaned,
    dates,
    url,
    type: suggestType({ text: cleaned, hasDate: dates.length > 0, hasUrl: Boolean(url) }),
    title: suggestTitle(cleaned),
  };
}
