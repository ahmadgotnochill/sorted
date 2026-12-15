import Stamp from "./Stamp";
import LocalTime from "./LocalTime";
import { ITEM_TYPES } from "@/lib/itemTypes";
import { safeUrl } from "@/lib/items";

// Shows a course's items grouped by type. React escapes every string, so a title like "<script>" is shown as text.
// Links are checked again with safeUrl() so an unsafe (non-http) link can never become a clickable href.
export default function ItemList({ items }) {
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
            {group.map((i) => {
              const link = i.type === "material" ? safeUrl(i.url) : null;
              return (
                <li key={i.id} className="item">
                  <h3 className="item__title">{i.title}</h3>
                  {i.type === "deadline" && i.due_at && (
                    <p className="item__when">Due <LocalTime iso={i.due_at} dateOnly={!i.due_has_time} /></p>
                  )}
                  {link && (
                    <a className="item__link" href={link.href} target="_blank" rel="noopener noreferrer">
                      Open {link.hostname.replace(/^www\./, "")}
                    </a>
                  )}
                  {i.body && (i.type === "announcement"
                    ? <p className="item__body">{i.body}</p>
                    : <details className="item__more"><summary>Show message</summary><p className="item__body">{i.body}</p></details>)}
                  <p className="item__meta">Added by {i.profiles?.display_name ?? "a classmate"}, <LocalTime iso={i.created_at} dateOnly /></p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  });
}
