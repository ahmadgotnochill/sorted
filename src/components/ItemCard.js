import Link from "next/link";
import Stamp from "./Stamp";
import LocalTime from "./LocalTime";
import ConfirmButton from "./ConfirmButton";
import { IconCheck, IconUnconfirmed } from "./Icons";
import { typeInfo } from "@/lib/itemTypes";
import { safeUrl } from "@/lib/items";
import { trustState, confirmedLabel } from "@/lib/trust";

// One item, used on the timeline, the course page and the detail page. It renders an <li>, so put it inside <ul className="entries">.
// It has no server-only imports, so it works both from server pages and inside the client-side TimelineList.
// React escapes every string (a title like "<script>" is shown as text); links are re-checked with safeUrl() before they become an href.
export default function ItemCard({ item, viewerId, classId, expanded = false, showCourse = true, showDetailsLink = true }) {
  const info = typeInfo(item.type);
  const trust = trustState(item, viewerId);
  const link = item.type === "material" ? safeUrl(item.url) : null;
  const base = `/spaces/${classId}/items/${item.id}`;

  return (
    <li className={`item${trust.unconfirmed ? " item--unconfirmed" : ""}`}>
      <div className="item__head">
        <Stamp kind={info.stamp}>{info.label}</Stamp>
        {showCourse && item.courses && <span className="item__course">{item.courses.name}</span>}
      </div>
      <h3 className="item__title">{item.title}</h3>

      {item.type === "deadline" && item.due_at && (
        <p className="item__when">Due <LocalTime iso={item.due_at} dateOnly={!item.due_has_time} /></p>
      )}
      {link && (
        <a className="item__link" href={link.href} target="_blank" rel="noopener noreferrer">
          Open {link.hostname.replace(/^www\./, "")}
        </a>
      )}
      {item.body && (item.type === "announcement" || expanded
        ? <p className="item__body">{item.body}</p>
        : <details className="item__more"><summary>Show message</summary><p className="item__body">{item.body}</p></details>)}

      <div className="trust">
        {trust.unconfirmed ? (
          <p className="trust__state trust__state--none"><IconUnconfirmed />{confirmedLabel(0)}</p>
        ) : (
          <p className="trust__state trust__state--ok"><IconCheck />{confirmedLabel(trust.count)}</p>
        )}
        {trust.canConfirm && <ConfirmButton classId={classId} itemId={item.id} revision={item.revision} title={item.title} />}
        {trust.viewerConfirmed && <p className="trust__note">You confirmed this.</p>}
        {trust.viewerIsAuthor && <p className="trust__note">{trust.corrected ? "You corrected this" : "You posted this"}, so a classmate needs to confirm it.</p>}
      </div>

      {trust.corrected && (
        <p className="item__edited">
          Corrected by {item.editor?.display_name ?? "a classmate"}, <LocalTime iso={item.updated_at} dateOnly />.{" "}
          <Link href={`${base}#changes`}>See what changed</Link>
        </p>
      )}
      <p className="item__meta">Added by {item.author?.display_name ?? "a classmate"}, <LocalTime iso={item.created_at} dateOnly /></p>
      {showDetailsLink && (
        <Link className="item__open" href={base} aria-label={`Details and correct: ${item.title}`}>Details and correct</Link>
      )}
    </li>
  );
}
