import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import AddCourseForm from "@/components/AddCourseForm";

export const metadata = { title: "Courses" };

export default async function CoursesPage({ params }) {
  const { classId } = await params;
  await requireMember(classId); // before ANY class data is read

  const [coursesRes, itemsRes] = await Promise.all([
    db().from("courses").select("id, name, code").eq("class_id", classId).order("name"),
    db().from("items").select("course_id, type").eq("class_id", classId),
  ]);
  if (coursesRes.error || itemsRes.error) throw new Error("Could not load courses.");
  const courses = coursesRes.data ?? [];

  // How many of each kind per course, counted here because the lists are small (one class).
  const counts = {};
  for (const { course_id, type } of itemsRes.data ?? []) {
    counts[course_id] ??= { deadline: 0, announcement: 0, material: 0 };
    counts[course_id][type] += 1;
  }
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  return (
    <main id="main" className="main main--tabs wrap">
      <h1>Courses</h1>

      {courses.length === 0 ? (
        <div className="empty">
          <h2>No courses yet</h2>
          <p>Add the first course below. Every deadline, notice and study link is filed under a course.</p>
        </div>
      ) : (
        <ul className="entries">
          {courses.map((c) => {
            const n = counts[c.id] ?? { deadline: 0, announcement: 0, material: 0 };
            return (
              <li key={c.id}>
                <Link href={`/spaces/${classId}/courses/${c.id}`} className="entry">
                  <span className="entry__text">
                    <span className="entry__name">{c.name}</span>
                    <span className="entry__meta">
                      {c.code ? `${c.code} · ` : ""}
                      {plural(n.deadline, "deadline", "deadlines")}, {plural(n.announcement, "notice", "notices")}, {plural(n.material, "study item", "study items")}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <section className="section" aria-labelledby="add-course-h">
        <h2 id="add-course-h" className="section__title">Add a course</h2>
        <AddCourseForm classId={classId} />
      </section>
    </main>
  );
}
