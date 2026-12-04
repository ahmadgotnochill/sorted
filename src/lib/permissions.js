import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { db } from "./supabase";
import { requireUser } from "./session";
import { isUuid } from "./validation";

/**
 * THE permission check for the whole app. Every page or action that touches a class space
 * calls this first. Because the database client bypasses RLS, this function is what stops
 * one class reading another class's data.
 *
 * Returns { user, classSpace, role } if the logged-in user is a member; otherwise shows a 404
 * (not a 403) so outsiders can't even learn that a class id exists.
 */
export const requireMember = cache(async (classId) => {
  const user = await requireUser();
  if (!isUuid(classId)) notFound();

  const { data, error } = await db()
    .from("class_members")
    .select("role, class_spaces(id, name, invite_code, created_by, created_at)")
    .eq("class_id", classId)
    .eq("user_id", user.userId)
    .maybeSingle();

  if (error) throw new Error("Could not check class membership.");
  if (!data || !data.class_spaces) notFound();
  return { user, classSpace: data.class_spaces, role: data.role };
});
