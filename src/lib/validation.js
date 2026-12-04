// Small input checks used by the server actions. Each returns { value } or { error }.
// Validation happens on the server because anything sent from a browser can be forged.

export function checkEmail(input) {
  const value = String(input ?? "").trim().toLowerCase();
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { error: "Enter a valid email address, like name@university.edu." };
  }
  return { value };
}

export function checkPassword(input) {
  const value = String(input ?? "");
  if (value.length < 8) return { error: "Use at least 8 characters for your password." };
  if (value.length > 72) return { error: "Use 72 characters or fewer for your password." };
  return { value };
}

export function checkName(input, label, min = 2, max = 60) {
  const value = String(input ?? "").trim().replace(/\s+/g, " ");
  if (value.length < min) return { error: `${label} needs at least ${min} characters.` };
  if (value.length > max) return { error: `${label} can be at most ${max} characters.` };
  return { value };
}

/** Only allow redirects to pages inside this app. Blocks "//evil.com" and "https://evil.com" (open-redirect attack). */
export function safeNext(input) {
  const value = String(input ?? "");
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : "/spaces";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value) => UUID.test(String(value ?? ""));
