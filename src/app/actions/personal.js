"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { addPersonal, deletePersonal, validatePersonal } from "@/lib/personal";
import { isUuid } from "@/lib/validation";

const text = (formData, key) => String(formData.get(key) ?? "");

export async function createPersonalEvent(_prev, formData) {
  const classId = text(formData, "classId");
  const { user } = await requireMember(classId); // the owner is always the logged-in user
  const values = Object.fromEntries(["title", "date", "start", "end", "tz"].map((k) => [k, text(formData, k)]));
  const checked = validatePersonal(values);
  if (checked.errors) return { errors: checked.errors, values };
  try {
    await addPersonal(db(), user.userId, checked.value);
  } catch (err) {
    console.error("createPersonalEvent failed:", err);
    return { formError: "Something went wrong on our side. Try again in a moment.", values };
  }
  revalidatePath(`/spaces/${classId}`, "layout");
  return { ok: true, added: checked.value.title };
}

export async function removePersonalEvent(formData) {
  const classId = text(formData, "classId");
  const { user } = await requireMember(classId);
  const id = text(formData, "eventId");
  if (isUuid(id)) await deletePersonal(db(), user.userId, id);
  revalidatePath(`/spaces/${classId}`, "layout");
}
