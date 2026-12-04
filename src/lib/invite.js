import { randomInt } from "node:crypto";

// 31 characters. I, L, O, 0 and 1 are left out because they get misread when typed from WhatsApp or a whiteboard.
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_LENGTH = 8;

/** Random code such as "K7M4QX9R". randomInt is cryptographically secure and unbiased (Math.random is not). */
export function generateInviteCode() {
  let code = "";
  for (let i = 0; i < INVITE_LENGTH; i++) code += INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)];
  return code;
}

/** Cleans what a person typed or pasted ("k7m4-qx9r " becomes "K7M4QX9R"). Returns null if it can't be a valid code. */
export function normalizeInviteCode(input) {
  const code = String(input ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== INVITE_LENGTH) return null;
  for (const ch of code) if (!INVITE_ALPHABET.includes(ch)) return null;
  return code;
}

/** Display form with a hyphen: "K7M4-QX9R". */
export function formatInviteCode(code) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
