"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireUser } from "@/lib/session";
import { checkName } from "@/lib/validation";
import { generateInviteCode, normalizeInviteCode } from "@/lib/invite";

const GENERIC = "Something went wrong on our side. Try again in a moment.";

/** Creates a class space and makes the creator its admin (the CR). Returns { error } or redirects. */
export async function createClassSpace(_prev, formData) {
  const user = await requireUser();
  const raw = String(formData.get("name") ?? "");
  const name = checkName(raw, "Class name", 2, 60);
  if (name.error) return { error: name.error, values: { name: raw } };

  let classId;
  try {
    // Two people could (very unlikely) get the same random code. The database's UNIQUE rule
    // rejects the second one with error 23505, and we simply try again with a new code.
    for (let attempt = 0; attempt < 5 && !classId; attempt++) {
      const { data, error } = await db()
        .from("class_spaces")
        .insert({ name: name.value, invite_code: generateInviteCode(), created_by: user.userId })
        .select("id")
        .single();
      if (!error) classId = data.id;
      else if (error.code !== "23505") throw error;
    }
    if (!classId) throw new Error("Could not generate a unique invite code.");

    const { error: memberError } = await db()
      .from("class_members")
      .insert({ class_id: classId, user_id: user.userId, role: "admin" });
    if (memberError) {
      await db().from("class_spaces").delete().eq("id", classId); // undo, so no orphan class is left behind
      throw memberError;
    }
  } catch (err) {
    console.error("createClassSpace failed:", err);
    return { error: GENERIC, values: { name: raw } };
  }
  redirect(`/spaces/${classId}`);
}

/** Joins a class space using an invite code (typed, pasted, or from a /join/CODE link). */
export async function joinClassSpace(_prev, formData) {
  const user = await requireUser();
  const raw = String(formData.get("code") ?? "");
  const code = normalizeInviteCode(raw);
  if (!code) return { error: "Invite codes have 8 letters and numbers, like K7M4-QX9R.", values: { code: raw } };

  let classId;
  try {
    const { data: classSpace, error } = await db()
      .from("class_spaces")
      .select("id")
      .eq("invite_code", code)
      .maybeSingle();
    if (error) throw error;
    if (!classSpace) return { error: "No class matches that code. Check it with whoever shared it.", values: { code: raw } };
    classId = classSpace.id;

    // ignoreDuplicates = "ON CONFLICT DO NOTHING": joining twice is harmless and never downgrades an admin.
    const { error: joinError } = await db()
      .from("class_members")
      .upsert({ class_id: classId, user_id: user.userId, role: "member" }, { onConflict: "class_id,user_id", ignoreDuplicates: true });
    if (joinError) throw joinError;
  } catch (err) {
    console.error("joinClassSpace failed:", err);
    return { error: GENERIC, values: { code: raw } };
  }
  redirect(`/spaces/${classId}`);
}
