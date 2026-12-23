"use client";
import { useActionState, useEffect, useState } from "react";
import Field from "./Field";
import SubmitButton from "./SubmitButton";
import { createPersonalEvent } from "@/app/actions/personal";

export default function PersonalForm({ classId }) {
  const [state, action] = useActionState(createPersonalEvent, {});
  const [tz, setTz] = useState("");
  useEffect(() => setTz(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  const e = state.errors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} className="panel stack" noValidate>
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="tz" value={tz} />
      {state.formError && <p className="form-error" role="alert">{state.formError}</p>}
      <Field label="Title" name="title" hint="For example: Gym, or Shift at the café." maxLength={100} defaultValue={v.title} error={e.title} required />
      <Field label="Date" name="date" type="date" defaultValue={v.date} error={e.date} required />
      <Field label="Starts" name="start" type="time" defaultValue={v.start} error={e.start} required />
      <Field label="Ends (optional)" name="end" type="time" defaultValue={v.end} error={e.end} />
      <SubmitButton pendingLabel="Adding…">Add private event</SubmitButton>
      <p className="muted" role="status">{state.ok ? `Added ${state.added}. Only you can see it.` : ""}</p>
    </form>
  );
}
