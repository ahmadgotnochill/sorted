import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { isUuid } from "@/lib/validation";
import { loadItems } from "@/lib/itemQueries";
import { filterMaterial, MATERIAL_KINDS } from "@/lib/material";
import ItemCard from "@/components/ItemCard";

export const metadata = { title: "Study material" };

export default async function MaterialPage({ params, searchParams }) {
  const { classId, courseId } = await params;
  const { user } = await requireMember(classId);
  if (!isUuid(courseId)) notFound();
  const { data: course, error } = await db().from("courses").select("name").eq("id", courseId).eq("class_id", classId).maybeSingle();
  if (error) throw new Error("Could not load the course.");
  if (!course) notFound();

  const show = (await searchParams)?.show;
  const kind = MATERIAL_KINDS.some((k) => k.value === show) ? show : "";
  const items = filterMaterial(await loadItems(classId, { type: "material", courseId }), kind);
  const coursePath = `/spaces/${classId}/courses/${courseId}`;

  return (
    <main id="main" className="main main--tabs wrap">
      <Link href={coursePath} className="back-link">{course.name}</Link>
      <h1>Study material</h1>
      <div role="group" aria-label="Filter by type" className="chips">
        {MATERIAL_KINDS.map((k) => (
          <Link key={k.value} href={k.value ? `${coursePath}/material?show=${k.value}` : `${coursePath}/material`} className="chip" scroll={false} aria-current={kind === k.value ? "true" : undefined}>{k.label}</Link>
        ))}
      </div>
      <section className="section">
        {items.length === 0 ? <p className="muted">Nothing here yet. Tap <strong>Add item</strong> to save a link or a note.</p> : (
          <ul className="entries">
            {items.map((i) => <ItemCard key={i.id} item={i} viewerId={user.userId} classId={classId} showCourse={false} expanded />)}
          </ul>
        )}
      </section>
    </main>
  );
}
