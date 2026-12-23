"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { isUuid } from "@/lib/validation";
import { validateItem } from "@/lib/items";
import { parseRevision, checkNote, confirmOutcome, correctOutcome } from "@/lib/corrections";

const GENERIC = "Something went wrong on our side. Try again in a moment.";
const text = (formData, key) => String(formData.get(key) ?? "");

/**
 * One-tap confirm. The rules (not your own post, not a stale version, no double counting) are enforced inside the
 * database function confirm_item, in one step. Returns { ok } or { error }.
 */
export async function confirmItem(_prev, formData) {
  const classId = text(formData, "classId");
  const { user } = await requireMember(classId); // FIRST: only members of this class may confirm its items

  const itemId = text(formData, "itemId");
  const revision = parseRevision(text(formData, "revision"));
  if (!isUuid(itemId) || revision === null) return { error: "That item could not be found." };

  try {
    const { data, error } = await db().rpc("confirm_item", { p_item: itemId, p_class: classId, p_user: user.userId, p_expected_revision: revision });
    if (error) throw error;
    revalidatePath(`/spaces/${classId}`, "layout"); // refresh every page of this class (timeline, course, detail)
    return confirmOutcome(data);
  } catch (err) {
    console.error("confirmItem failed:", err);
    return { error: GENERIC };
  }
}

/**
 * Correct an item's details. The browser only SUGGESTS values; this validates them again, then the database function
 * correct_item updates the item, records exactly what changed, and clears old confirmations, all or nothing.
 * The item's TYPE is read from the database, never from the form, so a correction cannot turn a deadline into something else.
 */
export async function correctItem(_prev, formData) {
  const classId = text(formData, "classId");
  const { user } = await requireMember(classId); // FIRST

  const itemId = text(formData, "itemId");
  const revision = parseRevision(text(formData, "revision"));
  if (!isUuid(itemId) || revision === null) return { formError: "That item could not be found." };

  try {
    const { data: item, error: loadError } = await db()
      .from("items").select("id, type, due_at, due_has_time").eq("id", itemId).eq("class_id", classId).maybeSingle();
    if (loadError) throw loadError;
    if (!item) return { formError: "This item no longer exists." };

    const raw = {
      type: item.type,
      title: text(formData, "title"),
      body: text(formData, "body"),
      url: text(formData, "url"),
      date: text(formData, "date"),
      time: text(formData, "time"),
      tz: text(formData, "tz"),
    };
    const checked = validateItem(raw);
    const note = checkNote(text(formData, "note"));
    const errors = { ...(checked.errors ?? {}), ...(note.error ? { note: note.error } : {}) };
    if (Object.keys(errors).length) return { errors };

    let { dueAt, dueHasTime } = checked.value;
    // If the person did not touch the date or time, keep the stored moment exactly. (Re-converting it from the clock time
    // could shift it if their device's time zone differs from the author's, and would record a change nobody made.)
    if (item.type === "deadline" && raw.date === text(formData, "origDate") && raw.time === text(formData, "origTime")) {
      dueAt = item.due_at;
      dueHasTime = item.due_has_time;
    }

    const v = checked.value;
    const { data, error } = await db().rpc("correct_item", {
      p_item: itemId, p_class: classId, p_user: user.userId, p_expected_revision: revision,
      p_title: v.title, p_body: v.body, p_url: v.url, p_due_at: dueAt, p_due_has_time: dueHasTime, p_note: note.value,
    });
    if (error) throw error;
    const outcome = correctOutcome(data);
    if (!outcome.ok) return outcome;
  } catch (err) {
    console.error("correctItem failed:", err);
    return { formError: GENERIC };
  }
  revalidatePath(`/spaces/${classId}`, "layout");
  redirect(`/spaces/${classId}/items/${itemId}?corrected=1`); // outside try/catch: redirect() works by throwing
}
