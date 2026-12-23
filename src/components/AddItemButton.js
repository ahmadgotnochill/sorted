"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconPlus } from "./Icons";

// The persistent "Add item" button (UI/UX review fix). Lives in the class layout, so it is on every tab.
// Hidden on the Add page itself. On a course page it pre-selects that course.
export default function AddItemButton({ classId }) {
  const pathname = usePathname();
  const addHref = `/spaces/${classId}/add`;
  if (pathname === addHref) return null;
  const course = pathname.match(/\/courses\/([0-9a-f-]{36})(?:\/material)?$/i)?.[1];
  return (
    <div className="fab-wrap">
      <Link href={course ? `${addHref}?course=${course}` : addHref} className="btn fab">
        <IconPlus />
        Add item
      </Link>
    </div>
  );
}
