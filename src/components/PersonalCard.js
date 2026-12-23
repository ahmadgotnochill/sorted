import Stamp from "./Stamp";
import LocalTime from "./LocalTime";

// A private event. It looks different from class items: dashed edge, shaded, "Only you" label.
export default function PersonalCard({ event, children }) {
  return (
    <li className="item item--private">
      <div className="item__head"><Stamp kind="ink">Only you</Stamp></div>
      <h3 className="item__title">{event.title}</h3>
      <p className="item__meta">
        <LocalTime iso={event.starts_at} />
        {event.ends_at && <> to <LocalTime iso={event.ends_at} timeOnly /></>}
      </p>
      {children}
    </li>
  );
}
