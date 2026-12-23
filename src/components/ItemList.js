import Stamp from "./Stamp";
import ItemCard from "./ItemCard";
import { ITEM_TYPES } from "@/lib/itemTypes";

// A course's items grouped by type (the course page). Each item is an ItemCard.
export default function ItemList({ items, viewerId, classId }) {
  return ITEM_TYPES.map((t) => {
    const group = items.filter((i) => i.type === t.value);
    if (t.value === "deadline") group.sort((a, b) => new Date(a.due_at) - new Date(b.due_at)); // soonest first
    return (
      <section key={t.value} className="section" aria-labelledby={`h-${t.value}`}>
        <h2 id={`h-${t.value}`} className="section__title">
          <Stamp kind={t.stamp}>{t.label}</Stamp>
          <span>{group.length}</span>
        </h2>
        {group.length === 0 ? (
          <p className="muted">Nothing here yet.</p>
        ) : (
          <ul className="entries">
            {group.map((i) => <ItemCard key={i.id} item={i} viewerId={viewerId} classId={classId} showCourse={false} />)}
          </ul>
        )}
      </section>
    );
  });
}
