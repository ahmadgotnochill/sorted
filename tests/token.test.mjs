import test from "node:test";
import assert from "node:assert/strict";
import { SignJWT } from "jose";
import { signToken, verifyToken } from "../src/lib/token.js";

const SECRET = "a".repeat(40);

test("a signed token verifies and returns the user", async () => {
  const token = await signToken({ userId: "u-1", name: "Ayesha" }, SECRET);
  assert.deepEqual(await verifyToken(token, SECRET), { userId: "u-1", name: "Ayesha" });
});
test("a token signed with a different secret is rejected", async () => {
  const token = await signToken({ userId: "u-1", name: "x" }, SECRET);
  assert.equal(await verifyToken(token, "b".repeat(40)), null);
});
test("a tampered token is rejected", async () => {
  const token = await signToken({ userId: "u-1", name: "x" }, SECRET);
  const [h, , s] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: "someone-else", name: "x" })).toString("base64url");
  assert.equal(await verifyToken(`${h}.${forged}.${s}`, SECRET), null);
});
test("an expired token is rejected", async () => {
  const key = new TextEncoder().encode(SECRET);
  const old = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("u-1").setIssuedAt(1).setExpirationTime(2).sign(key);
  assert.equal(await verifyToken(old, SECRET), null);
});
test("garbage and unsigned (alg none) tokens are rejected", async () => {
  assert.equal(await verifyToken("garbage", SECRET), null);
  const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"sub":"u-1"}').toString("base64url")}.`;
  assert.equal(await verifyToken(none, SECRET), null);
});
test("a short secret is refused", async () => {
  await assert.rejects(signToken({ userId: "u", name: "n" }, "short"));
});
