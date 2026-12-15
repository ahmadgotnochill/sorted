import { requireMember } from "@/lib/permissions";
import TabBar from "@/components/TabBar";
import AddItemButton from "@/components/AddItemButton";

// Wraps every page inside one class space with the tab bar and the persistent "Add item" button.
// Layouts don't re-run on every in-app navigation, so each page ALSO calls requireMember itself.
export default async function ClassLayout({ children, params }) {
  const { classId } = await params;
  await requireMember(classId);
  return (
    <>
      <TabBar classId={classId} />
      {children}
      <AddItemButton classId={classId} />
    </>
  );
}
