import Link from "next/link";
import { listPersonal } from "@/lib/personal";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { loadItems } from "@/lib/itemQueries";
import { parseFilters } from "@/lib/timeline";
import { countUnconfirmed } from "@/lib/trust";
import TimelineFilters from "@/components/TimelineFilters";
import TimelineList from "@/components/TimelineList";

export const metadata = { title: "Timeline" };

export default async function TimelinePage({ params, searchParams }) {
  const { classId } = await params;
  const { user } = await requireMember(classId); // before ANY class data is read

  const { data: courses, error } = await db().from("courses").select("id, name, code").eq("class_id", classId).order("name");
  if (error) throw new Error("Could not load courses.");

  // The filters come from the address, so they are validated: unknown types and courses from other classes are ignored.
  const filters = parseFilters(await searchParams, (courses ?? []).map((c) => c.id));
  const items = await loadItems(classId, { type: filters.type, courseId: filters.course });
  // Private events have no type or course, so a filtered view shows class items only.
  const filtered = Boolean(filters.type || filters.course);
  const events = filtered ? [] : await listPersonal(db(), user.userId);
  const unconfirmed = countUnconfirmed(items);
  const base = `/spaces/${classId}/timeline`;

  return (
    <main id="main" className="main main--tabs wrap">
      <h1>Timeline</h1>
      <p className="muted">
        {items.length} {items.length === 1 ? "item" : "items"}
        {unconfirmed > 0 && <>, <strong>{unconfirmed} nobody has confirmed yet</strong></>}
      </p>
      <p><Link href={`/spaces/${classId}/personal`} className="btn btn--ghost">My private events</Link></p>
      <TimelineFilters base={base} courses={courses ?? []} filters={filters} />
      <TimelineList items={items} viewerId={user.userId} classId={classId} filtered={filtered} events={events} clearHref={base} />
    </main>
  );
}
