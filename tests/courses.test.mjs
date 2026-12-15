import test from "node:test";
import assert from "node:assert/strict";
import { checkCourse, isDuplicateCourse } from "../src/lib/courses.js";

test("course name is cleaned; code is optional", () => {
  assert.deepEqual(checkCourse({ name: "  Data   Structures ", code: " CS 201 " }).value, { name: "Data Structures", code: "CS 201" });
  assert.deepEqual(checkCourse({ name: "Calculus", code: "" }).value, { name: "Calculus", code: null });
  assert.deepEqual(checkCourse({ name: "Calculus" }).value, { name: "Calculus", code: null });
});
test("course limits", () => {
  assert.ok(checkCourse({ name: "A" }).errors.name);
  assert.ok(checkCourse({ name: "x".repeat(81) }).errors.name);
  assert.ok(checkCourse({ name: "Calculus", code: "x".repeat(21) }).errors.code);
  assert.deepEqual(Object.keys(checkCourse({ name: "", code: "x".repeat(21) }).errors).sort(), ["code", "name"]);
});
test("duplicates are found ignoring case and spacing", () => {
  assert.ok(isDuplicateCourse(["Algorithms", "Calculus"], "  algorithms "));
  assert.ok(!isDuplicateCourse(["Algorithms"], "Algorithms II"));
  assert.ok(!isDuplicateCourse([], "Algorithms"));
});
