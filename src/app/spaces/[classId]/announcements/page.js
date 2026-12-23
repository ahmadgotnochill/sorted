import { requireMember } from "@/lib/permissions";
import { loadItems } from "@/lib/itemQueries";
import ItemCard from "@/components/ItemCard";

export const metadata = { title: "Announcements" };

export default async function AnnouncementsPage({ params }) {
  const { classId } = await params;
  const { user } = await requireMember(classId);
  const items = await loadItems(classId, { type: "announcement" }); // already newest first
  return (
    <main id="main" className="main main--tabs wrap">
      <h1>Announcements</h1>
      <p className="muted">Newest first.</p>
      {items.length === 0 ? (
        <div className="empty">
          <h2>No announcements yet</h2>
          <p>Tap <strong>Add item</strong> and paste a notice from your class chat.</p>
        </div>
      ) : (
        <ul className="entries">
          {items.map((i) => <ItemCard key={i.id} item={i} viewerId={user.userId} classId={classId} />)}
        </ul>
      )}
    </main>
  );
}
