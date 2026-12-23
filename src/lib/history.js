// Turns a stored edit ("changes" JSON from the item_edits table) into a list the screen can show.
// Pure functions (unit-tested in tests/history.test.mjs). Dates are NOT formatted here: they need the viewer's time zone,
// so the screen formats them in the browser.

const ORDER = ["due", "title", "url", "body"];
const LABELS = { due: "Due date", title: "Title", url: "Link", body: "Message" };

/** changes -> [{ key, label, from, to }], always in the same order; unknown or malformed parts are skipped. */
export function describeChanges(changes) {
  if (!changes || typeof changes !== "object") return [];
  return ORDER.filter((key) => changes[key] && typeof changes[key] === "object" && "from" in changes[key] && "to" in changes[key])
    .map((key) => ({ key, label: LABELS[key], from: changes[key].from, to: changes[key].to }));
}
