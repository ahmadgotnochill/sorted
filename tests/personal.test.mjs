import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { listPersonal, addPersonal, deletePersonal, validatePersonal } from "../src/lib/personal.js";
import { buildTimeline } from "../src/lib/timeline.js";
import { filterMaterial } from "../src/lib/material.js";

// A tiny in-memory stand-in for the database client that really applies the .eq() filters.
function fakeDb(rows) {
  return {
    rows,
    from() {
      const filters = [];
      let remove = false;
      const match = (r) => filters.every(([k, v]) => r[k] === v);
      const q = {
        select: () => q, order: () => q, limit: () => q,
        eq: (k, v) => (filters.push([k, v]), q),
        delete: () => ((remove = true), q),
        insert: async (row) => (rows.push({ id: `n${rows.length}`, ...row }), { error: null }),
        then(done) {
          const data = rows.filter(match);
          if (remove) for (const r of data) rows.splice(rows.indexOf(r), 1);
          done({ data, error: null });
        },
      };
      return q;
    },
  };
}
const seed = () => fakeDb([{ id: "e1", user_id: "alice", title: "Gym", starts_at: "2026-12-28T12:00:00Z", ends_at: null }]);

test("another member cannot read my private events", async () => {
  const db = seed();
  assert.equal((await listPersonal(db, "alice")).length, 1);
  assert.deepEqual(await listPersonal(db, "bob"), []);
});

test("another member cannot delete my private event", async () => {
  const db = seed();
  await deletePersonal(db, "bob", "e1");
  assert.equal(db.rows.length, 1);
  await deletePersonal(db, "alice", "e1");
  assert.equal(db.rows.length, 0);
});

test("a new event belongs to the given user, whatever else is passed in", async () => {
  const db = fakeDb([]);
  await addPersonal(db, "alice", { title: "Shift", startsAt: "x", endsAt: null, user_id: "bob" });
  assert.equal(db.rows[0].user_id, "alice");
});

test("only lib/personal.js touches the personal_events table", () => {
  const files = readdirSync("src", { recursive: true }).map(String).filter((f) => f.endsWith(".js"));
  const users = files.filter((f) => readFileSync(join("src", f), "utf8").includes('from("personal_events")'));
  assert.deepEqual(users, [join("lib", "personal.js")]);
});

test("the server actions take the owner from requireMember, never from the form", () => {
  const src = readFileSync("src/app/actions/personal.js", "utf8");
  assert.equal(src.match(/await requireMember\(classId\)/g).length, 2);
  assert.ok(!/text\(formData, "user/.test(src));
});

test("validation: time zone conversion, overnight shift, bad input", () => {
  const v = validatePersonal({ title: "Shift", date: "2026-12-31", start: "22:00", end: "02:00", tz: "Asia/Karachi" }).value;
  assert.equal(v.startsAt, "2026-12-31T17:00:00.000Z");
  assert.equal(v.endsAt, "2026-12-31T21:00:00.000Z");
  const bad = validatePersonal({ title: "", date: "2026-02-30", start: "", end: "", tz: "Asia/Karachi" }).errors;
  assert.deepEqual(Object.keys(bad).sort(), ["date", "start", "title"]);
});

test("timeline: private events merge by time and finished ones are left out", () => {
  const items = [{ id: "d", type: "deadline", title: "Quiz", due_at: "2026-12-28T15:00:00Z" }];
  const events = [
    { id: "a", title: "Gym", starts_at: "2026-12-28T12:00:00Z", ends_at: null },
    { id: "old", title: "Old", starts_at: "2026-12-01T12:00:00Z", ends_at: null },
  ];
  const t = buildTimeline(items, { now: new Date("2026-12-23T00:00:00Z"), tz: "UTC", events });
  assert.deepEqual(t.upcoming[0].items.map((i) => i.id), ["a", "d"]);
  assert.equal(t.past.length, 0);
});

test("study material filter: links, notes, and no other item types", () => {
  const items = [
    { id: 1, type: "material", url: "https://a.com/x", body: null },
    { id: 2, type: "material", url: null, body: "note" },
    { id: 3, type: "announcement", body: "no" },
  ];
  const ids = (k) => filterMaterial(items, k).map((i) => i.id);
  assert.deepEqual([ids(""), ids("link"), ids("note")], [[1, 2], [1], [2]]);
});
