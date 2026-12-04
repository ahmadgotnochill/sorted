import test from "node:test";
import assert from "node:assert/strict";
import { generateInviteCode, normalizeInviteCode, formatInviteCode, INVITE_ALPHABET } from "../src/lib/invite.js";

test("generated codes are 8 characters from the safe alphabet", () => {
  for (let i = 0; i < 500; i++) {
    const code = generateInviteCode();
    assert.equal(code.length, 8);
    for (const ch of code) assert.ok(INVITE_ALPHABET.includes(ch), `bad character ${ch}`);
  }
});
test("the alphabet leaves out look-alike characters", () => {
  for (const ch of "ILO01") assert.ok(!INVITE_ALPHABET.includes(ch));
});
test("generated codes are essentially unique", () => {
  const seen = new Set(Array.from({ length: 2000 }, generateInviteCode));
  assert.equal(seen.size, 2000);
});
test("normalize cleans pasted codes", () => {
  assert.equal(normalizeInviteCode(" k7m4-qx9r "), "K7M4QX9R");
  assert.equal(normalizeInviteCode("K7M4 QX9R"), "K7M4QX9R");
});
test("normalize rejects wrong length or forbidden characters", () => {
  assert.equal(normalizeInviteCode("K7M4"), null);
  assert.equal(normalizeInviteCode("K7M4QX9RZ"), null);
  assert.equal(normalizeInviteCode("K7M4QX9O"), null); // letter O is not in the alphabet
  assert.equal(normalizeInviteCode(null), null);
});
test("format adds a hyphen", () => assert.equal(formatInviteCode("K7M4QX9R"), "K7M4-QX9R"));
