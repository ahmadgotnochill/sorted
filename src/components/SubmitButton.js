"use client";
import { useFormStatus } from "react-dom";

// Disables itself and changes its label while the server action runs, which also stops double submits.
export default function SubmitButton({ children, pendingLabel = "Working…", ...props }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn--block" disabled={pending} aria-busy={pending} {...props}>
      {pending ? pendingLabel : children}
    </button>
  );
}
