import Link from "next/link";
import { ITEM_TYPES } from "@/lib/itemTypes";
import { filterHref } from "@/lib/timeline";

// The type and course filters. They are plain links (?type=...&course=...), so the back button works, a filtered
// view can be bookmarked or shared, and the SERVER does the filtering. The selected chip is filled in and marked aria-current.
export default function TimelineFilters({ base, courses, filters }) {
  const chip = (label, change, active) => (
    <Link key={label + (change.type ?? change.course ?? "")} href={filterHref(base, filters, change)} scroll={false} className="chip" aria-current={active ? "true" : undefined}>
      {label}
    </Link>
  );
  return (
    <div className="filters">
      <div role="group" aria-label="Filter by type" className="chips">
        {chip("All types", { type: "" }, filters.type === "")}
        {ITEM_TYPES.map((t) => chip(t.plural, { type: t.value }, filters.type === t.value))}
      </div>
      {courses.length > 0 && (
        <div role="group" aria-label="Filter by course" className="chips">
          {chip("All courses", { course: "" }, filters.course === "")}
          {courses.map((c) => chip(c.name, { course: c.id }, filters.course === c.id))}
        </div>
      )}
    </div>
  );
}
