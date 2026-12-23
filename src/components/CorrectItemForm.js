"use client";
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import Field from "./Field";
import { TextArea } from "./FormControls";
import SubmitButton from "./SubmitButton";
import { correctItem } from "@/app/actions/reviews";
import { describeWhen, isoToWall, isRealDate, isValidTime } from "@/lib/items";

// The correction form, prefilled with the item's current details. Only deadlines show the date fields, only study material
// shows the link. The type cannot be changed here (the server reads it from the database anyway).
// "revision" is the version the person is looking at: if someone else corrects the item first, the server says so
// instead of silently overwriting their work.
export default function CorrectItemForm({ classId, item }) {
  const [state, action] = useActionState(correctItem, {});
  const e = state.errors ?? {};

  const [title, setTitle] = useState(item.title);
  const [body, setBody] = useState(item.body ?? "");
  const [url, setUrl] = useState(item.url ?? "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [orig, setOrig] = useState({ date: "", time: "" }); // what the date/time boxes first showed, so the server can tell "untouched"
  const [note, setNote] = useState("");
  const [tz, setTz] = useState("");

  // The stored moment is exact (UTC); the boxes show it as the clock reads in THIS person's time zone.
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    setTz(zone);
    if (item.type === "deadline" && item.due_at && zone) {
      const wall = isoToWall(item.due_at, zone);
      const first = { date: wall.date, time: item.due_has_time ? wall.time : "" };
      setDate(first.date); setTime(first.time); setOrig(first);
    }
  }, [item.type, item.due_at, item.due_has_time]);

  const dateOk = isRealDate(date);
  const timeOk = isValidTime(time);

  return (
    <form action={action} className="panel stack" noValidate>
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="itemId" value={item.id} />
      <input type="hidden" name="revision" value={item.revision} />
      <input type="hidden" name="tz" value={tz} />
      <input type="hidden" name="origDate" value={orig.date} />
      <input type="hidden" name="origTime" value={orig.time} />
      {state.formError && <p className="form-error" role="alert">{state.formError}</p>}

      <Field label="Title" name="title" value={title} onChange={(ev) => setTitle(ev.target.value)} maxLength={150} error={e.title} required />

      {item.type === "deadline" && (
        <>
          <div className="field-pair">
            <Field label="Due date" name="date" type="date" value={date} onChange={(ev) => setDate(ev.target.value)} error={e.date} required />
            <Field label="Time (optional)" name="time" type="time" value={time} onChange={(ev) => setTime(ev.target.value)} error={e.time} />
          </div>
          {dateOk && (
            <p className="readback" role="status">
              Saving as <strong>{describeWhen(date, timeOk ? time : "")}</strong>
              {!timeOk && " (no time, so it counts until the end of that day)"}
            </p>
          )}
        </>
      )}

      {item.type === "material" && (
        <Field label="Link" name="url" type="text" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false}
          value={url} onChange={(ev) => setUrl(ev.target.value)} error={e.url} />
      )}

      <TextArea label={item.type === "material" ? "Note" : "Message"} name="body" rows={5} value={body} onChange={(ev) => setBody(ev.target.value)} maxLength={5000} error={e.body} />

      <Field label="What did you change? (optional)" name="note" value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={200}
        hint="For example: Prof moved it to Monday. Classmates see this in the change history." error={e.note} />

      <p className="muted" style={{ margin: 0 }}>
        Saving a correction clears the confirmations, because classmates confirmed the old details. They will be asked to check the new ones.
      </p>
      <SubmitButton pendingLabel="Saving…">Save correction</SubmitButton>
      <Link href={`/spaces/${classId}/timeline`} className="btn btn--ghost btn--block">Cancel</Link>
    </form>
  );
}
