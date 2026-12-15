// Multi-line and drop-down siblings of Field.js, with the same label / hint / error wiring.
function describedBy(id, error, hint) {
  return [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
}

export function TextArea({ label, name, error, hint, ...props }) {
  const id = `f-${name}`;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      {hint && <span className="field__hint" id={`${id}-hint`}>{hint}</span>}
      <textarea id={id} name={name} className="input textarea" aria-invalid={error ? "true" : undefined} aria-describedby={describedBy(id, error, hint)} {...props} />
      {error && <p className="field__error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

export function Select({ label, name, error, hint, children, ...props }) {
  const id = `f-${name}`;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      {hint && <span className="field__hint" id={`${id}-hint`}>{hint}</span>}
      <select id={id} name={name} className="input" aria-invalid={error ? "true" : undefined} aria-describedby={describedBy(id, error, hint)} {...props}>{children}</select>
      {error && <p className="field__error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}
