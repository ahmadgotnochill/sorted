"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { checkCourse, isDuplicateCourse } from "@/lib/courses";

const GENERIC = "Something went wrong on our side. Try again in a moment.";
const text = (formData, key) => String(formData.get(key) ?? "");

/** Any member can add a course to their class space. Returns { errors } or { ok: true }. */
export async function addCourse(_prev, formData) {
  const classId = text(formData, "classId");
  const { user } = await requireMember(classId); // FIRST: no membership, no access (404 for outsiders)

  const values = { name: text(formData, "name"), code: text(formData, "code") };
  const checked = checkCourse(values);
  if (checked.errors) return { errors: checked.errors, values };

  try {
    const { data: existing, error: listError } = await db().from("courses").select("name").eq("class_id", classId);
    if (listError) throw listError;
    if (isDuplicateCourse((existing ?? []).map((c) => c.name), checked.value.name)) {
      return { errors: { name: "This class already has a course with that name." }, values };
    }

    const { error } = await db()
      .from("courses")
      .insert({ class_id: classId, name: checked.value.name, code: checked.value.code, created_by: user.userId });
    if (error) {
      // 23505 = the database's UNIQUE (class_id, name) rule: someone added the same course a moment ago.
      if (error.code === "23505") return { errors: { name: "This class already has a course with that name." }, values };
      throw error;
    }
  } catch (err) {
    console.error("addCourse failed:", err);
    return { formError: GENERIC, values };
  }
  revalidatePath(`/spaces/${classId}/courses`);
  return { ok: true, added: checked.value.name };
}
