"use client";
import { useActionState } from "react";
import Field from "./Field";
import SubmitButton from "./SubmitButton";
import { addCourse } from "@/app/actions/courses";

export default function AddCourseForm({ classId }) {
  const [state, action] = useActionState(addCourse, {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="panel stack" noValidate>
      <input type="hidden" name="classId" value={classId} />
      {state.formError && <p className="form-error" role="alert">{state.formError}</p>}
      <Field label="Course name" name="name" hint="For example: Data Structures." maxLength={80} defaultValue={state.values?.name} error={e.name} required />
      <Field label="Course code (optional)" name="code" hint="For example: CS-201." maxLength={20} autoComplete="off" defaultValue={state.values?.code} error={e.code} />
      <SubmitButton pendingLabel="Adding…">Add course</SubmitButton>
      <p className="muted" role="status" aria-live="polite" style={{ margin: 0, minHeight: "1.5rem" }}>{state.ok ? `Added ${state.added}.` : ""}</p>
    </form>
  );
}
