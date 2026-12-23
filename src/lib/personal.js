// Private events. This is the ONLY file that touches the personal_events table (a unit test enforces that),
// and every query is tied to one user id, which must come from the server session and never from a form.
import { checkName } from "./validation.js";
import { isRealDate, isValidTime, isValidTimeZone, wallTimeToUtc } from "./items.js";

const table = (client) => client.from("personal_events");

export async function listPersonal(client, userId) {
  const { data, error } = await table(client).select("id, title, starts_at, ends_at")
    .eq("user_id", userId).order("starts_at").limit(500);
  if (error) throw error;
  return data ?? [];
}

export async function addPersonal(client, userId, v) {
  const { error } = await table(client).insert({ user_id: userId, title: v.title, starts_at: v.startsAt, ends_at: v.endsAt });
  if (error) throw error;
}

/** Deleting someone else's id matches no row, because both filters must match. */
export async function deletePersonal(client, userId, id) {
  const { error } = await table(client).delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

export function validatePersonal({ title, date, start, end, tz }) {
  const errors = {};
  const name = checkName(title, "Title", 2, 100);
  if (name.error) errors.title = name.error;
  if (!isRealDate(date)) errors.date = "Choose a date.";
  else if (!isValidTimeZone(tz)) errors.date = "We couldn't read your device's time zone. Reload and try again.";
  if (!isValidTime(start)) errors.start = "Choose a start time.";
  if (end && (!isValidTime(end) || end === start)) errors.end = "Choose an end time after the start, or leave it empty.";
  if (Object.keys(errors).length) return { errors };

  const startsAt = wallTimeToUtc(date, start, tz);
  let endsAt = null;
  if (end) {
    // An end earlier than the start means an overnight shift: it ends the next day.
    const endDate = new Date(`${date}T00:00:00Z`);
    if (end < start) endDate.setUTCDate(endDate.getUTCDate() + 1);
    endsAt = wallTimeToUtc(endDate.toISOString().slice(0, 10), end, tz).toISOString();
  }
  return { value: { title: name.value, startsAt: startsAt.toISOString(), endsAt } };
}
