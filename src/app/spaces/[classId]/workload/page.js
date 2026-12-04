import { requireMember } from "@/lib/permissions";
import ComingSoon from "@/components/ComingSoon";

export const metadata = { title: "Workload" };

export default async function WorkloadPage({ params }) {
  await requireMember((await params).classId);
  return (
    <main id="main" className="main main--tabs wrap">
      <ComingSoon title="Workload" stamps={[]}>A view of the busy weeks, where several deadlines land together, will appear here.</ComingSoon>
    </main>
  );
}
