// Small checks and message-mapping for confirming and correcting. Pure functions (unit-tested in tests/corrections.test.mjs).

const GENERIC = "Something went wrong on our side. Try again in a moment.";

/** The revision number the person was looking at, as a whole number >= 1; otherwise null. */
export function parseRevision(input) {
  const text = String(input ?? "").trim();
  if (!/^\d{1,9}$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 ? n : null;
}

/** The optional "what changed?" note. Returns { value } (null when empty) or { error }. */
export function checkNote(input) {
  const value = String(input ?? "").trim().replace(/\s+/g, " ");
  if (value.length > 200) return { error: "Keep the note under 200 characters." };
  return { value: value || null };
}

/** The confirm_item function answers { status }. Maps it to what the person sees. */
export function confirmOutcome(result) {
  switch (result?.status) {
    case "ok": return { ok: true };
    case "own_item": return { error: "You wrote the current version, so a classmate needs to confirm it." };
    case "stale": return { error: "This item was just corrected, so your confirmation was not counted. The new details are showing now. Check them, then confirm again." };
    case "not_found": return { error: "This item no longer exists." };
    default: return { error: GENERIC };
  }
}

/** Same for correct_item. */
export function correctOutcome(result) {
  switch (result?.status) {
    case "ok": return { ok: true };
    case "stale": return { formError: "Someone corrected this item while you were editing. Reload the page to see their version, then make your correction again." };
    case "no_change": return { formError: "You haven't changed anything yet." };
    case "not_found": return { formError: "This item no longer exists." };
    default: return { formError: GENERIC };
  }
}
