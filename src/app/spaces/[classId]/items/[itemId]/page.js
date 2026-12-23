import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { isUuid } from "@/lib/validation";
import { loadItem } from "@/lib/itemQueries";
import { trustState } from "@/lib/trust";
import ItemCard from "@/components/ItemCard";
import ChangeLog from "@/components/ChangeLog";
import CorrectItemForm from "@/components/CorrectItemForm";

export const metadata = { title: "Item" };

export default async function ItemPage({ params, searchParams }) {
  const { classId, itemId } = await params;
  const { user } = await requireMember(classId);
  if (!isUuid(itemId)) notFound();

  // loadItem filters on the class too, so an item id from ANOTHER class is a 404, not a leak.
  const item = await loadItem(classId, itemId);
  if (!item) notFound();

  const { data: edits, error } = await db()
    .from("item_edits")
    .select("revision, changes, note, created_at, editor:profiles!edited_by(display_name)")
    .eq("item_id", itemId)
    .order("revision", { ascending: false });
  if (error) {
    console.error("Loading item history failed:", error);
    throw new Error("Could not load the change history.");
  }

  const trust = trustState(item, user.userId);
  const justCorrected = (await searchParams).corrected === "1";

  return (
    <main id="main" className="main main--tabs wrap">
      <Link href={`/spaces/${classId}/timeline`} className="back-link">Back to timeline</Link>
      <h1>{item.title}</h1>
      {justCorrected && (
        <p className="banner" role="status">Correction saved. The old confirmations were cleared, so classmates will check the new details.</p>
      )}

      <ul className="entries">
        <ItemCard item={item} viewerId={user.userId} classId={classId} expanded showDetailsLink={false} />
      </ul>

      <section className="section" aria-labelledby="who-h">
        <h2 id="who-h" className="section__title">Who confirmed</h2>
        <p>{trust.count === 0 ? "Nobody yet." : trust.names.join(", ")}</p>
      </section>

      <section className="section" id="changes" aria-labelledby="changes-h">
        <h2 id="changes-h" className="section__title">Changes <span>{(edits ?? []).length}</span></h2>
        <ChangeLog edits={edits ?? []} />
      </section>

      <section className="section" aria-labelledby="correct-h">
        <h2 id="correct-h" className="section__title">Correct this item</h2>
        <p className="muted">Spotted a wrong date or detail? Any member can fix it. Every correction is recorded above.</p>
        <CorrectItemForm classId={classId} item={{ id: item.id, type: item.type, title: item.title, body: item.body, url: item.url, due_at: item.due_at, due_has_time: item.due_has_time, revision: item.revision }} />
      </section>
    </main>
  );
}
