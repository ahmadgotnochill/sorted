import { requireMember } from "@/lib/permissions";
import ComingSoon from "@/components/ComingSoon";

export const metadata = { title: "Courses" };

export default async function CoursesPage({ params }) {
  await requireMember((await params).classId);
  return (
    <main id="main" className="main main--tabs wrap">
      <ComingSoon title="Courses" stamps={[["deadline","Deadline"],["notice","Notice"],["study","Study"]]}>Each course will get its own space for deadlines, notices and study material.</ComingSoon>
    </main>
  );
}
