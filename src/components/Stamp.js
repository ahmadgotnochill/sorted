// A rubber-stamp label. kind: deadline | notice | study | ink. Pass tilt for a hand-stamped look (use sparingly).
export default function Stamp({ kind = "ink", tilt = false, children }) {
  return <span className={`stamp stamp--${kind}${tilt ? " stamp--tilt" : ""}`}>{children}</span>;
}
