"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconClass, IconCourses, IconTimeline, IconWorkload, IconNotices } from "./Icons";

// Needs "use client" only because it reads the current URL to mark the active tab.
export default function TabBar({ classId }) {
  const pathname = usePathname();
  const base = `/spaces/${classId}`;
  const tabs = [
    { href: base, label: "Class", Icon: IconClass },
    { href: `${base}/announcements`, label: "Notices", Icon: IconNotices },
    { href: `${base}/courses`, label: "Courses", Icon: IconCourses },
    { href: `${base}/timeline`, label: "Timeline", Icon: IconTimeline },
    { href: `${base}/workload`, label: "Workload", Icon: IconWorkload },
  ];
  return (
    <nav className="tabbar" aria-label="Class sections">
      {tabs.map(({ href, label, Icon }) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
          <Icon />
          {label}
        </Link>
      ))}
    </nav>
  );
}
