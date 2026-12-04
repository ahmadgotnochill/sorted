"use client";
import { useActionState } from "react";
import Link from "next/link";
import Field from "./Field";
import SubmitButton from "./SubmitButton";
import { login, signup } from "@/app/actions/auth";

// useActionState wires a form to a server action: it returns the action's last result ({errors, values})
// so we can show messages and refill the fields (React clears forms after submit otherwise).
export function LoginForm({ next }) {
  const [state, action] = useActionState(login, {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="panel stack" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.formError && <p className="form-error" role="alert">{state.formError}</p>}
      <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" defaultValue={state.values?.email} error={e.email} required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" error={e.password} required />
      <SubmitButton pendingLabel="Logging in…">Log in</SubmitButton>
      <p className="muted">
        New here? <Link href={next && next !== "/spaces" ? `/signup?next=${encodeURIComponent(next)}` : "/signup"}>Create an account</Link>
      </p>
    </form>
  );
}

export function SignupForm({ next }) {
  const [state, action] = useActionState(signup, {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="panel stack" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.formError && <p className="form-error" role="alert">{state.formError}</p>}
      <Field label="Your name" name="name" autoComplete="name" hint="Classmates will see this." defaultValue={state.values?.name} error={e.name} required />
      <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" defaultValue={state.values?.email} error={e.email} required />
      <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters." error={e.password} required />
      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      <p className="muted">
        Already registered? <Link href={next && next !== "/spaces" ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Log in</Link>
      </p>
    </form>
  );
}
