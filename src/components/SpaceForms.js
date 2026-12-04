"use client";
import { useActionState } from "react";
import Field from "./Field";
import SubmitButton from "./SubmitButton";
import { createClassSpace, joinClassSpace } from "@/app/actions/spaces";

export function CreateClassForm() {
  const [state, action] = useActionState(createClassSpace, {});
  return (
    <form action={action} className="panel stack" noValidate>
      <Field label="Class name" name="name" hint="For example: BSCS Fall 2026, Section B." maxLength={60} defaultValue={state.values?.name} error={state.error} required />
      <SubmitButton pendingLabel="Creating…">Create class</SubmitButton>
    </form>
  );
}

// Two modes: typed code (the /spaces page), or a confirm button for a /join/CODE link (code is pre-filled and hidden).
export function JoinClassForm({ code }) {
  const [state, action] = useActionState(joinClassSpace, {});
  if (code) {
    return (
      <form action={action} className="stack">
        <input type="hidden" name="code" value={code} />
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <SubmitButton pendingLabel="Joining…">Join this class</SubmitButton>
      </form>
    );
  }
  return (
    <form action={action} className="panel stack" noValidate>
      <Field label="Invite code" name="code" hint="Eight letters and numbers, like K7M4-QX9R." className="input--code" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={12} defaultValue={state.values?.code} error={state.error} required />
      <SubmitButton pendingLabel="Joining…">Join class</SubmitButton>
    </form>
  );
}
