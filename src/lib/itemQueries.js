import "server-only";
import { db } from "./supabase";

// One SELECT used by every page that shows items, so they all get the same fields.
// Why the "!created_by" style hints: items reach profiles several ways (created_by, last_edited_by, and through the
// item_confirmations and item_edits tables), so plain "profiles(...)" is ambiguous and the real database rejects it.
// Every embed from items to profiles must name the column it follows.
export const ITEM_SELECT = [
  "id", "course_id", "type", "title", "body", "url", "due_at", "due_has_time",
  "created_at", "updated_at", "revision", "created_by", "last_edited_by",
  "author:profiles!created_by(display_name)",
  "editor:profiles!last_edited_by(display_name)",
  "courses(name, code)",
  "item_confirmations(user_id, profiles!user_id(display_name))",
].join(", ");

const MAX_ITEMS = 500; // a class has dozens, not thousands; the cap just keeps a page from ever growing without limit

/** Items of one class, optionally narrowed by type and/or course. The class filter is ALWAYS applied. Caller must have passed requireMember. */
export async function loadItems(classId, { type = "", courseId = "" } = {}) {
  let query = db().from("items").select(ITEM_SELECT).eq("class_id", classId);
  if (type) query = query.eq("type", type);
  if (courseId) query = query.eq("course_id", courseId);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(MAX_ITEMS);
  if (error) {
    console.error("Loading items failed:", error); // the real reason shows in the terminal / Vercel logs
    throw new Error("Could not load items.");
  }
  return data ?? [];
}

/** One item, but only if it belongs to this class (so an item id from another class gives null). */
export async function loadItem(classId, itemId) {
  const { data, error } = await db().from("items").select(ITEM_SELECT).eq("id", itemId).eq("class_id", classId).maybeSingle();
  if (error) {
    console.error("Loading item failed:", error);
    throw new Error("Could not load the item.");
  }
  return data;
}
