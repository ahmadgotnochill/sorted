"use server";
// Server actions: functions that run ONLY on the server but can be called from a form.
// Next.js also checks the request's Origin header on actions, which blocks cross-site form posts.

import { redirect } from "next/navigation";
import { db, authClient } from "@/lib/supabase";
import { createSession, destroySession } from "@/lib/session";
import { checkEmail, checkPassword, checkName, safeNext } from "@/lib/validation";

const GENERIC = "Something went wrong on our side. Try again in a moment.";
const text = (formData, key) => String(formData.get(key) ?? "");

export async function signup(_prev, formData) {
  const values = { name: text(formData, "name"), email: text(formData, "email"), next: text(formData, "next") };
  const name = checkName(values.name, "Your name", 2, 40);
  const email = checkEmail(values.email);
  const password = checkPassword(text(formData, "password"));

  const errors = {};
  if (name.error) errors.name = name.error;
  if (email.error) errors.email = email.error;
  if (password.error) errors.password = password.error;
  if (Object.keys(errors).length) return { errors, values };

  let userId;
  try {
    // 1. Create the account in Supabase Auth. email_confirm:true skips the confirmation email
    //    (see PROJECT_NOTES.md > Known limitations for why, and the planned fix).
    const { data, error } = await db().auth.admin.createUser({
      email: email.value,
      password: password.value,
      email_confirm: true,
    });
    if (error) {
      if (error.code === "email_exists" || /already|registered/i.test(error.message)) {
        return { errors: { email: "That email already has an account. Log in instead." }, values };
      }
      if (error.code === "weak_password") return { errors: { password: error.message }, values };
      throw error;
    }
    userId = data.user.id;

    // 2. Create the matching profile row. If that fails, undo step 1 so we never leave a half-made account.
    const { error: profileError } = await db().from("profiles").insert({ id: userId, display_name: name.value });
    if (profileError) {
      await db().auth.admin.deleteUser(userId);
      throw profileError;
    }
    await createSession({ userId, name: name.value });
  } catch (err) {
    console.error("signup failed:", err);
    return { formError: GENERIC, values };
  }
  redirect(safeNext(values.next)); // outside try/catch: redirect() works by throwing
}

export async function login(_prev, formData) {
  const values = { email: text(formData, "email"), next: text(formData, "next") };
  const email = checkEmail(values.email);
  const password = text(formData, "password");
  if (email.error) return { errors: { email: email.error }, values };
  if (!password) return { errors: { password: "Enter your password." }, values };

  try {
    // Supabase Auth checks the password (it stores only a hash, never the password itself).
    const { data, error } = await authClient().auth.signInWithPassword({ email: email.value, password });
    if (error || !data?.user) {
      // Same message for "no such email" and "wrong password" so attackers can't probe which emails exist.
      return { formError: "That email and password don't match. Check them and try again.", values };
    }
    const { data: profile } = await db().from("profiles").select("display_name").eq("id", data.user.id).maybeSingle();
    await createSession({ userId: data.user.id, name: profile?.display_name ?? email.value.split("@")[0] });
  } catch (err) {
    console.error("login failed:", err);
    return { formError: GENERIC, values };
  }
  redirect(safeNext(values.next));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
