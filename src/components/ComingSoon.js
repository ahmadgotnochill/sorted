import Stamp from "./Stamp";

// Placeholder for tabs whose features arrive in a later build step.
export default function ComingSoon({ title, children, stamps = [] }) {
  return (
    <div className="stack">
      <h1>{title}</h1>
      <div className="empty">
        <h2>Not built yet</h2>
        <p>{children}</p>
        {stamps.length > 0 && (
          <div className="stamps">{stamps.map(([kind, label]) => <Stamp key={label} kind={kind}>{label}</Stamp>)}</div>
        )}
      </div>
    </div>
  );
}
