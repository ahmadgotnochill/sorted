// Pure login-token logic (no Next.js, no cookies), kept separate so it can be unit-tested on its own.
import { SignJWT, jwtVerify } from "jose";

export const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // stay logged in for 30 days

const keyFrom = (secret) => {
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters.");
  return new TextEncoder().encode(secret);
};

/** Makes a signed token (a JWT) holding the user id and name. Anyone can read it, nobody can alter it without the secret. */
export async function signToken({ userId, name }, secret) {
  return new SignJWT({ name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(keyFrom(secret));
}

/** Returns { userId, name } for a genuine, unexpired token, otherwise null. Never throws on bad input. */
export async function verifyToken(token, secret) {
  try {
    const { payload } = await jwtVerify(token, keyFrom(secret), { algorithms: ["HS256"] });
    return payload.sub ? { userId: payload.sub, name: payload.name ?? "" } : null;
  } catch {
    return null; // bad signature, expired, or garbage: treat as logged out
  }
}
