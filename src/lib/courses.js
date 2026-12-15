// Validation for courses. Pure functions (unit-tested in tests/courses.test.mjs).
import { checkName } from "./validation.js";

/** Returns { value: { name, code } } or { errors }. The code (like "CS-301") is optional. */
export function checkCourse(raw) {
  const errors = {};
  const name = checkName(raw.name, "Course name", 2, 80);
  if (name.error) errors.name = name.error;

  const code = String(raw.code ?? "").trim().replace(/\s+/g, " ");
  if (code.length > 20) errors.code = "Course codes can be at most 20 characters.";

  if (Object.keys(errors).length) return { errors };
  return { value: { name: name.value, code: code || null } };
}

/**
 * The database's UNIQUE rule treats "Algorithms" and "algorithms" as different courses.
 * People would see that as a duplicate, so we also compare ignoring upper/lower case.
 */
export const isDuplicateCourse = (existingNames, name) => {
  const key = name.trim().toLowerCase();
  return existingNames.some((n) => n.trim().toLowerCase() === key);
};
