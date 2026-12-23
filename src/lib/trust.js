// "Is this item confirmed?" in one place, so the card, the timeline summary and the detail page always agree.
// Pure functions (unit-tested in tests/trust.test.mjs).
//
// The rule: an item is confirmed by classmates OTHER than whoever wrote its current version.
// (If the author counted, "confirmed by 1" would mean nothing: the poster would vouch for themselves.)
// The database clears all confirmations when an item is corrected, because people confirmed the OLD details.

/** Who wrote the current version: the last person to correct it, or the original poster if nobody has. */
export const authorOf = (item) => item.last_edited_by ?? item.created_by ?? null;

/**
 * item: a row from the items query (with item_confirmations: [{ user_id, profiles: { display_name } }]).
 * Returns everything the screen needs to decide what to show.
 */
export function trustState(item, viewerId) {
  const authorId = authorOf(item);
  // Defensive: even if a row for the author somehow existed, it would not count.
  const rows = (item.item_confirmations ?? []).filter((c) => c.user_id !== authorId);
  const viewerIsAuthor = viewerId != null && viewerId === authorId;
  const viewerConfirmed = rows.some((c) => c.user_id === viewerId);
  return {
    count: rows.length,
    unconfirmed: rows.length === 0,
    names: rows.map((c) => c.profiles?.display_name ?? "a classmate"),
    viewerIsAuthor,
    viewerConfirmed,
    canConfirm: !viewerIsAuthor && !viewerConfirmed,
    corrected: (item.revision ?? 1) > 1,
  };
}

/** How many of these items nobody has confirmed yet. */
export const countUnconfirmed = (items) => items.filter((i) => trustState(i, null).unconfirmed).length;

export const confirmedLabel = (count) => (count === 0 ? "Nobody has confirmed this yet" : `Confirmed by ${count}`);
