import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireEnv } from "./env";
import { signToken, verifyToken, MAX_AGE_SECONDS } from "./token";

// Our login cookie. Supabase Auth checks the password once; after that this signed cookie
// proves who the person is. Signed (HS256) means the browser can read nothing it could edit
// without us noticing, and httpOnly means page JavaScript cannot read it at all.
export const COOKIE_NAME = "sorted_session";
export async function createSession({ userId, name }) {
  const token = await signToken({ userId, name }, requireEnv("SESSION_SECRET"));
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // HTTPS only when deployed
    sameSite: "lax", // not sent on cross-site POSTs, which blunts CSRF
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE_NAME);
}

/** Current user or null. cache() means it runs once per request even if many components ask. */
export const getSession = cache(async () => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return token ? verifyToken(token, requireEnv("SESSION_SECRET")) : null;
});

/** Use at the top of any protected page or action: sends logged-out visitors to /login and returns to where they were going. */
export async function requireUser(returnTo) {
  const session = await getSession();
  if (!session) redirect(returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : "/login");
  return session;
}
