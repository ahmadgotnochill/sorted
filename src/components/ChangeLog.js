import LocalTime from "./LocalTime";
import { describeChanges } from "@/lib/history";

// The edit history of one item, newest first: who corrected it, when, what changed (before -> after) and their note.
// Dates go through LocalTime so each viewer sees them in their own time zone. React escapes all text.
function Value({ change, side }) {
  const v = change[side];
  if (change.key === "due") {
    return v?.at ? <LocalTime iso={v.at} dateOnly={!v.has_time} /> : <span>no date</span>;
  }
  return v ? <q className="change__text">{v}</q> : <span>empty</span>;
}

export default function ChangeLog({ edits }) {
  if (edits.length === 0) return <p className="muted">Nobody has corrected this item.</p>;
  return (
    <ol className="changelog">
      {edits.map((e) => (
        <li key={e.revision} className="changelog__entry">
          <p className="changelog__who">
            <strong>{e.editor?.display_name ?? "A classmate"}</strong> corrected this, <LocalTime iso={e.created_at} />
          </p>
          {e.note && <p className="changelog__note">{e.note}</p>}
          <ul className="changelog__changes">
            {describeChanges(e.changes).map((c) => (
              <li key={c.key}>
                <span className="changelog__label">{c.label}:</span>{" "}
                {c.key === "body" ? (
                  <details className="item__more">
                    <summary>The message was changed. Show before and after</summary>
                    <p className="item__body"><strong>Before:</strong> {c.from || "(empty)"}</p>
                    <p className="item__body"><strong>After:</strong> {c.to || "(empty)"}</p>
                  </details>
                ) : (
                  <><Value change={c} side="from" /> <span aria-label="changed to">→</span> <Value change={c} side="to" /></>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
