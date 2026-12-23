"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ConfirmButton from "./ConfirmButton";
import LocalTime from "./LocalTime";
import { IconCheck, IconUnconfirmed } from "./Icons";
import { buildWorkload, headline, shortDate, weekRange, HEAVY_AT } from "@/lib/workload";
import { trustState, confirmedLabel } from "@/lib/trust";

// Like the timeline, weeks are worked out in the browser: which week a 2 am deadline belongs to (and which week
// is "now") depends on the viewer's time zone, and the server only knows UTC.

const plural = (n) => `${n} ${n === 1 ? "deadline" : "deadlines"}`;

// A circle drawn the way a student circles a date in red pen: slightly lopsided, ends overshooting.
const PenRing = () => (
  <svg className="week__ring" viewBox="0 0 44 36" aria-hidden="true">
    <path d="M30 5C17 0 3 8 3 19c0 10 10 15 21 14 11-1 18-8 17-17C40 7 30 2 17 5" />
  </svg>
);

function weekSpokenLabel(w) {
  return [
    `Week of ${weekRange(w.key)}: ${w.count === 0 ? "no deadlines" : plural(w.count)}`,
    w.heavy && "heavy week",
    w.isCurrent && "this week",
    w.isPast && "past",
  ].filter(Boolean).join(", ");
}

function WeekTile({ week, selected, onSelect }) {
  const classes = ["week", `week--${week.level}`, week.isPast && "week--past", week.isCurrent && "week--now"].filter(Boolean).join(" ");
  return (
    <li>
      <button type="button" className={classes} aria-pressed={selected} aria-current={week.isCurrent ? "date" : undefined}
        aria-label={weekSpokenLabel(week)} aria-controls="week-detail" onClick={() => onSelect(week.key)}>
        <span className="week__date">{shortDate(week.key)}</span>
        <span className="week__count">
          {week.heavy && <PenRing />}
          <span>{week.count || "·"}</span>
        </span>
        <span className="week__now">{week.isCurrent ? "Now" : ""}</span>
      </button>
    </li>
  );
}

function Row({ item, viewerId, classId }) {
  const trust = trustState(item, viewerId);
  const passed = new Date(item.due_at) < new Date();
  return (
    <li className={`item${trust.unconfirmed ? " item--unconfirmed" : ""}`}>
      <p className="item__when">
        <LocalTime iso={item.due_at} dateOnly={!item.due_has_time} />
        {passed && <span className="due-passed"> (passed)</span>}
      </p>
      <Link className="due-title" href={`/spaces/${classId}/items/${item.id}`}>{item.title}</Link>
      <div className="trust">
        {trust.unconfirmed
          ? <p className="trust__state trust__state--none"><IconUnconfirmed />{confirmedLabel(0)}</p>
          : <p className="trust__state trust__state--ok"><IconCheck />{confirmedLabel(trust.count)}</p>}
        {trust.canConfirm && <ConfirmButton classId={classId} itemId={item.id} revision={item.revision} title={item.title} />}
        {trust.viewerConfirmed && <p className="trust__note">You confirmed this.</p>}
        {trust.viewerIsAuthor && <p className="trust__note">A classmate needs to confirm this.</p>}
      </div>
    </li>
  );
}

function WeekDetail({ week, viewerId, classId }) {
  return (
    <>
      <h2 className="section__title">Week of {weekRange(week.key)}</h2>
      {week.count === 0 ? (
        <p className="muted">Nothing is due {week.isCurrent ? "this week" : "in this week"}.</p>
      ) : (
        <p>
          <strong>{plural(week.count)}</strong>
          {week.heavy && ", a heavy week"}
          {week.unconfirmed > 0 && `. ${week.unconfirmed} nobody has confirmed yet`}.
        </p>
      )}
      {week.courses.map((course) => (
        <div key={course.id} className="day">
          <h3 className="day__title">{course.name} <span className="muted">({course.items.length})</span></h3>
          <ul className="entries">
            {course.items.map((i) => <Row key={i.id} item={i} viewerId={viewerId} classId={classId} />)}
          </ul>
        </div>
      ))}
    </>
  );
}

export default function WorkloadView({ items, classStart, viewerId, classId }) {
  const [view, setView] = useState(null);
  const [picked, setPicked] = useState(null); // survives a refresh after "Confirm"
  const detail = useRef(null);

  useEffect(() => setView(buildWorkload(items, { now: new Date(), classStart })), [items, classStart]);

  if (!view) return <p className="muted" aria-busy="true">Counting your weeks…</p>;

  const selectedKey = view.weeks.some((w) => w.key === picked) ? picked : view.currentKey;
  const selected = view.weeks.find((w) => w.key === selectedKey);

  const select = (key) => {
    setPicked(key);
    // On a small phone the details can be below the screen. "nearest" scrolls only as far as needed.
    requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "nearest" }));
  };

  return (
    <>
      <p className="headline">{headline(view)}</p>

      <ol className="strip" aria-label="Weeks, oldest first. Each shows its number of deadlines.">
        {view.weeks.map((w) => <WeekTile key={w.key} week={w} selected={w.key === selectedKey} onSelect={select} />)}
      </ol>

      <ul className="legend">
        <li><span className="swatch week--1" />1 deadline</li>
        <li><span className="swatch week--2" />2</li>
        <li><span className="swatch week--3" />{HEAVY_AT} or more (heavy)</li>
      </ul>

      {view.outside > 0 && (
        <p className="muted">
          {view.outside === 1 ? "1 deadline falls" : `${view.outside} deadlines fall`} outside these weeks. <Link href={`/spaces/${classId}/timeline`}>See the timeline</Link>
        </p>
      )}

      <section id="week-detail" ref={detail} className="section week-detail" aria-live="polite">
        <WeekDetail week={selected} viewerId={viewerId} classId={classId} />
      </section>
    </>
  );
}
