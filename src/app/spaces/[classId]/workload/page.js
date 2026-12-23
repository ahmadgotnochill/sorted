import { requireMember } from "@/lib/permissions";
import { loadItems } from "@/lib/itemQueries";
import WorkloadView from "@/components/WorkloadView";

export const metadata = { title: "Workload" };

export default async function WorkloadPage({ params }) {
  const { classId } = await params;
  const { user, classSpace } = await requireMember(classId); // before ANY class data is read
  const deadlines = await loadItems(classId, { type: "deadline" }); // every course: that is the point of this page

  return (
    <main id="main" className="main main--tabs wrap">
      <h1>Workload</h1>
      <WorkloadView items={deadlines} classStart={classSpace.created_at} viewerId={user.userId} classId={classId} />
    </main>
  );
}
