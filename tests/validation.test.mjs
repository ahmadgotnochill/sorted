import test from "node:test";
import assert from "node:assert/strict";
import { checkEmail, checkPassword, checkName, safeNext, isUuid } from "../src/lib/validation.js";

test("email is trimmed and lower-cased; bad emails rejected", () => {
  assert.equal(checkEmail("  Ayesha@Uni.EDU ").value, "ayesha@uni.edu");
  assert.ok(checkEmail("nope").error);
  assert.ok(checkEmail("a@b").error);
});
test("password length limits", () => {
  assert.ok(checkPassword("short").error);
  assert.equal(checkPassword("longenough").value, "longenough");
  assert.ok(checkPassword("x".repeat(73)).error);
});
test("names are trimmed, collapsed and length-checked", () => {
  assert.equal(checkName("  BSCS   Fall  2026 ", "Class name").value, "BSCS Fall 2026");
  assert.ok(checkName("a", "Class name").error);
  assert.ok(checkName("x".repeat(61), "Class name").error);
});
test("safeNext only allows in-app paths (open-redirect protection)", () => {
  assert.equal(safeNext("/join/ABC"), "/join/ABC");
  assert.equal(safeNext("https://evil.com"), "/spaces");
  assert.equal(safeNext("//evil.com"), "/spaces");
  assert.equal(safeNext("/\\evil.com"), "/spaces");
  assert.equal(safeNext(undefined), "/spaces");
});
test("uuid check", () => {
  assert.ok(isUuid("123e4567-e89b-12d3-a456-426614174000"));
  assert.ok(!isUuid("not-a-uuid"));
  assert.ok(!isUuid("1; drop table"));
});
