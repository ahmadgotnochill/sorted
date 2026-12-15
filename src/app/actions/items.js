"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { validateItem } from "@/lib/items";
import { isUuid } from "@/lib/validation";

const GENERIC = "Something went wrong on our side. Try again in a moment.";
const text = (formData, key) => String(formData.get(key) ?? "");

/**
 * Saves a confirmed item. The browser only SUGGESTED the date, type and title; everything is validated
 * again here, because anything sent from a browser can be forged. Returns { errors } or redirects to the course.
 */
export async function createItem(_prev, formData) {
  const classId = text(formData, "classId");
  const { user } = await requireMember(classId); // FIRST: only members of this class may add to it

  const courseId = text(formData, "courseId");
  const checked = validateItem({
    type: text(formData, "type"),
    title: text(formData, "title"),
    body: text(formData, "body"),
    url: text(formData, "url"),
    date: text(formData, "date"),
    time: text(formData, "time"),
    tz: text(formData, "tz"),
  });
  if (checked.errors) return { errors: checked.errors };
  if (!isUuid(courseId)) return { errors: { courseId: "Choose a course." } };

  try {
    // The course must belong to THIS class. (The database also enforces this with a composite foreign key.)
    const { data: course, error: courseError } = await db()
      .from("courses").select("id").eq("id", courseId).eq("class_id", classId).maybeSingle();
    if (courseError) throw courseError;
    if (!course) return { errors: { courseId: "That course isn't in this class. Choose another." } };

    const v = checked.value;
    const { error } = await db().from("items").insert({
      class_id: classId,
      course_id: courseId,
      type: v.type,
      title: v.title,
      body: v.body,
      url: v.url,
      due_at: v.dueAt,
      due_has_time: v.dueHasTime,
      created_by: user.userId,
    });
    if (error) throw error;
  } catch (err) {
    console.error("createItem failed:", err);
    return { formError: GENERIC };
  }
  redirect(`/spaces/${classId}/courses/${courseId}`); // outside try/catch: redirect() works by throwing
}
