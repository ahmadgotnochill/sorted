import test from "node:test";
import assert from "node:assert/strict";
import { authorOf, trustState, countUnconfirmed, confirmedLabel } from "../src/lib/trust.js";

const A = "u-author", B = "u-bilal", C = "u-chand";
const row = (over = {}) => ({ id: "i1", created_by: A, last_edited_by: null, revision: 1, item_confirmations: [], ...over });
const conf = (id, name) => ({ user_id: id, profiles: { display_name: name } });

test("the author of the current version is the poster, until someone corrects it", () => {
  assert.equal(authorOf(row()), A);
  assert.equal(authorOf(row({ last_edited_by: B, revision: 2 })), B);
  assert.equal(authorOf(row({ created_by: null })), null);
});

test("a new item has no confirmations and is highlighted as unconfirmed", () => {
  const t = trustState(row(), B);
  assert.equal(t.count, 0);
  assert.equal(t.unconfirmed, true);
  assert.equal(t.canConfirm, true);
  assert.equal(confirmedLabel(t.count), "Nobody has confirmed this yet");
});

test("confirmations are counted and named", () => {
  const t = trustState(row({ item_confirmations: [conf(B, "Bilal"), conf(C, "Chand")] }), "someone-else");
  assert.equal(t.count, 2);
  assert.equal(t.unconfirmed, false);
  assert.deepEqual(t.names, ["Bilal", "Chand"]);
  assert.equal(confirmedLabel(2), "Confirmed by 2");
});

test("the author cannot confirm their own post", () => {
  const t = trustState(row(), A);
  assert.equal(t.viewerIsAuthor, true);
  assert.equal(t.canConfirm, false);
});

test("someone who already confirmed cannot confirm twice", () => {
  const t = trustState(row({ item_confirmations: [conf(B, "Bilal")] }), B);
  assert.equal(t.viewerConfirmed, true);
  assert.equal(t.canConfirm, false);
});

test("after a correction, the corrector is the author and the original poster may confirm", () => {
  const corrected = row({ last_edited_by: B, revision: 2 });
  assert.equal(trustState(corrected, B).canConfirm, false);
  assert.equal(trustState(corrected, A).canConfirm, true);
  assert.equal(trustState(corrected, A).corrected, true);
  assert.equal(trustState(row(), A).corrected, false);
});

test("a stray confirmation row from the author never counts", () => {
  const t = trustState(row({ item_confirmations: [conf(A, "Ayesha")] }), B);
  assert.equal(t.count, 0);
  assert.equal(t.unconfirmed, true);
});

test("missing names and missing lists are handled", () => {
  assert.deepEqual(trustState(row({ item_confirmations: [{ user_id: B, profiles: null }] }), C).names, ["a classmate"]);
  assert.equal(trustState({ id: "x", created_by: A }, C).count, 0);
});

test("counting items nobody has confirmed", () => {
  const items = [row(), row({ item_confirmations: [conf(B, "Bilal")] }), row()];
  assert.equal(countUnconfirmed(items), 2);
  assert.equal(countUnconfirmed([]), 0);
});
