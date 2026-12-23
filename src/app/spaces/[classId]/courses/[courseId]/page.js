import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { isUuid } from "@/lib/validation";
import ItemList from "@/components/ItemList";
import { loadItems } from "@/lib/itemQueries";

export const metadata = { title: "Course" };

export default async function CoursePage({ params }) {
  const { classId, courseId } = await params;
  const { user } = await requireMember(classId);
  if (!isUuid(courseId)) notFound();

  // Both filters matter: a course id from ANOTHER class returns nothing here, so it can't be read by guessing ids.
  const { data: course, error } = await db().from("courses").select("id, name, code").eq("id", courseId).eq("class_id", classId).maybeSingle();
  if (error) throw new Error("Could not load the course.");
  if (!course) notFound();

  const items = await loadItems(classId, { courseId });

  return (
    <main id="main" className="main main--tabs wrap">
      <Link href={`/spaces/${classId}/courses`} className="back-link">All courses</Link>
      <h1>{course.name}</h1>
      {course.code && <p className="muted">{course.code}</p>}
      <p><Link href={`/spaces/${classId}/courses/${courseId}/material`} className="btn btn--ghost">Study material list</Link></p>
      {items.length === 0 && (
        <div className="empty">
          <h2>Nothing here yet</h2>
          <p>Tap <strong>Add item</strong> to paste a message from your class chat. It becomes a deadline, a notice or study material.</p>
        </div>
      )}
      <ItemList items={items} viewerId={user.userId} classId={classId} />
    </main>
  );
}
