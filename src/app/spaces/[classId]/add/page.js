import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { isUuid } from "@/lib/validation";
import AddItemForm from "@/components/AddItemForm";

export const metadata = { title: "Add item" };

export default async function AddItemPage({ params, searchParams }) {
  const { classId } = await params;
  await requireMember(classId);

  const { data: courses, error } = await db().from("courses").select("id, name, code").eq("class_id", classId).order("name");
  if (error) throw new Error("Could not load courses.");

  if (!courses || courses.length === 0) {
    return (
      <main id="main" className="main main--tabs wrap stack">
        <h1>Add an item</h1>
        <div className="empty">
          <h2>Add a course first</h2>
          <p>Every item is filed under a course, and this class doesn't have one yet.</p>
          <Link href={`/spaces/${classId}/courses`} className="btn">Go to courses</Link>
        </div>
      </main>
    );
  }

  // ?course=ID pre-selects a course, but only if it really is one of THIS class's courses.
  const wanted = (await searchParams).course;
  const defaultCourseId = isUuid(wanted) && courses.some((c) => c.id === wanted) ? wanted : "";

  return (
    <main id="main" className="main main--tabs wrap">
      <h1>Add an item</h1>
      <p className="muted">Paste a message, check what we found, then save.</p>
      <AddItemForm classId={classId} courses={courses} defaultCourseId={defaultCourseId} />
    </main>
  );
}
