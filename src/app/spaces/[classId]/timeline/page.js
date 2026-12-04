import { requireMember } from "@/lib/permissions";
import ComingSoon from "@/components/ComingSoon";

export const metadata = { title: "Timeline" };

export default async function TimelinePage({ params }) {
  await requireMember((await params).classId);
  return (
    <main id="main" className="main main--tabs wrap">
      <ComingSoon title="Timeline" stamps={[["deadline","Deadline"]]}>One timeline of every deadline across all your courses will appear here.</ComingSoon>
    </main>
  );
}
