"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ItemCard from "./ItemCard";
import PersonalCard from "./PersonalCard";
import { buildTimeline } from "@/lib/timeline";

// Which day a deadline falls on, and whether it has already passed, depends on the VIEWER's clock and time zone.
// The server runs on UTC and can't know them, so the grouping happens here, in the browser, after the page loads.
// (Rendering it on the server too would show different text from the browser and React would complain.)
export default function TimelineList({ items, viewerId, classId, filtered, clearHref, events }) {
  const [view, setView] = useState(null);
  useEffect(() => setView(buildTimeline(items, { now: new Date(), events })), [items, events]);

  if (!view) return <p className="muted" aria-busy="true">Building your timeline…</p>;

  const card = (i) => i.type === "private" ? <PersonalCard key={i.id} event={i} /> : <ItemCard key={i.id} item={i} viewerId={viewerId} classId={classId} />;
  const deadlineCount = view.upcoming.reduce((n, d) => n + d.items.filter((i) => i.type === "deadline").length, 0);

  if (items.length === 0 && view.upcoming.length === 0) {
    return filtered ? (
      <div className="empty">
        <h2>Nothing matches these filters</h2>
        <p>Try a different type or course.</p>
        <Link href={clearHref} className="btn btn--ghost">Clear filters</Link>
      </div>
    ) : (
      <div className="empty">
        <h2>No items yet</h2>
        <p>Tap <strong>Add item</strong> and paste a message from your class chat. It will show up here in date order.</p>
      </div>
    );
  }

  return (
    <>
      {view.upcoming.length > 0 && (
        <section className="section" aria-labelledby="tl-up">
          <h2 id="tl-up" className="section__title">Coming up <span>{deadlineCount} {deadlineCount === 1 ? "deadline" : "deadlines"}</span></h2>
          {view.upcoming.map((day) => (
            <div key={day.key} className="day">
              <h3 className="day__title">{day.label}</h3>
              <ul className="entries">{day.items.map(card)}</ul>
            </div>
          ))}
        </section>
      )}
      {view.posted.length > 0 && (
        <section className="section" aria-labelledby="tl-posted">
          <h2 id="tl-posted" className="section__title">Notices and study material <span>newest first</span></h2>
          <ul className="entries">{view.posted.map(card)}</ul>
        </section>
      )}
      {view.past.length > 0 && (
        <section className="section" aria-labelledby="tl-past">
          <details className="past">
            <summary id="tl-past">Deadlines already passed ({view.past.length})</summary>
            <ul className="entries">{view.past.map(card)}</ul>
          </details>
        </section>
      )}
    </>
  );
}
