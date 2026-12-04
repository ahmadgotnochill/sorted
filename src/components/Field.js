// One labelled input. The error is linked to the input with aria-describedby so screen readers announce it.
export default function Field({ label, name, error, hint, className = "", ...inputProps }) {
  const id = `f-${name}`;
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      {hint && <span className="field__hint" id={`${id}-hint`}>{hint}</span>}
      <input id={id} name={name} className={`input ${className}`} aria-invalid={error ? "true" : undefined} aria-describedby={describedBy} {...inputProps} />
      {error && <p className="field__error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}
