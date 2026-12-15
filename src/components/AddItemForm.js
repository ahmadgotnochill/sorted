"use client";
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import Field from "./Field";
import { TextArea, Select } from "./FormControls";
import SubmitButton from "./SubmitButton";
import Stamp from "./Stamp";
import { createItem } from "@/app/actions/items";
import { analyseMessage } from "@/lib/messageParse";
import { ITEM_TYPES } from "@/lib/itemTypes";
import { describeWhen, isRealDate, isValidTime } from "@/lib/items";

const NO_ANALYSIS = { dates: [] };

// The paste-and-confirm screen. The flow:
//   1. Paste a message. We look for a date (chrono-node), a link, a type and a title, ALL AS SUGGESTIONS.
//   2. The person confirms the suggested date with a button, or types their own, and can edit everything.
//   3. Only the Save button sends anything to the server, which validates it again.
// All fields are "controlled" (React keeps their values in state), so nothing typed is lost if the server finds an error.
export default function AddItemForm({ classId, courses, defaultCourseId = "" }) {
  const [state, action] = useActionState(createItem, {});
  const e = state.errors ?? {};

  const [message, setMessage] = useState("");
  const [analysis, setAnalysis] = useState(NO_ANALYSIS);
  const [type, setType] = useState("announcement");
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(defaultCourseId);
  const [url, setUrl] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [tz, setTz] = useState("");
  const [touched, setTouched] = useState({ type: false, title: false, url: false }); // once a person edits a field, we stop overwriting it
  const [dismissed, setDismissed] = useState(false);

  // The browser knows the person's time zone, the server does not (Vercel runs on UTC). Sent with the form.
  useEffect(() => setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || ""), []);

  function onMessage(event) {
    const value = event.target.value;
    const a = analyseMessage(value);
    setMessage(value);
    setAnalysis(a);
    setDismissed(false);
    if (!touched.type) setType(a.type);
    if (!touched.title) setTitle(a.title);
    if (!touched.url) setUrl(a.url);
  }

  const useSuggestion = (d) => { setDate(d.date); setTime(d.time ?? ""); };
  const isUsing = (d) => date === d.date && time === (d.time ?? "");
  const showSuggestions = type === "deadline" && analysis.dates.length > 0 && !dismissed;

  const dateOk = isRealDate(date);
  const timeOk = isValidTime(time);
  let passed = false;
  if (dateOk) {
    const [y, m, d] = date.split("-").map(Number);
    const [hh, mm] = timeOk ? time.split(":").map(Number) : [23, 59];
    passed = new Date(y, m - 1, d, hh, mm) < new Date();
  }

  return (
    <form action={action} className="stack" noValidate>
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="tz" value={tz} />
      {state.formError && <p className="form-error" role="alert">{state.formError}</p>}

      <div className="panel stack">
        <TextArea
          label="Paste the message"
          name="body"
          rows={6}
          value={message}
          onChange={onMessage}
          maxLength={5000}
          hint="Copy it from WhatsApp and paste it here. We'll look for a date and a link. Nothing is saved until you press Save."
          error={e.body}
        />

        <fieldset className="choices" aria-describedby="type-note">
          <legend className="field__label">What is it?</legend>
          {ITEM_TYPES.map((t) => (
            <label key={t.value} className="choice">
              <input
                type="radio"
                name="type"
                value={t.value}
                checked={type === t.value}
                onChange={() => { setType(t.value); setTouched((x) => ({ ...x, type: true })); }}
              />
              <span className="choice__text">
                <Stamp kind={t.stamp}>{t.label}</Stamp>
                <small>{t.hint}</small>
              </span>
            </label>
          ))}
          <p id="type-note" className="field__hint" style={{ margin: 0 }}>
            {message && !touched.type ? "We picked this from your message. Change it if it's wrong." : ""}
          </p>
          {e.type && <p className="field__error" role="alert">{e.type}</p>}
        </fieldset>
      </div>

      {/* The suggestion. A live region, so a screen reader announces it when it appears. */}
      <div aria-live="polite">
        {showSuggestions && (
          <section className="suggest" aria-labelledby="suggest-h">
            <h2 id="suggest-h" className="suggest__title">
              {analysis.dates.length === 1 ? "We found a date in your message" : "We found these dates in your message"}
            </h2>
            <ul className="suggest__list">
              {analysis.dates.map((d) => (
                <li key={`${d.date}-${d.time}`} className="suggest__item">
                  <div>
                    <p className="suggest__when">{describeWhen(d.date, d.time)}{!d.time && <span className="muted"> (no time given)</span>}</p>
                    <p className="muted suggest__from">from “{d.matched}”</p>
                  </div>
                  {isUsing(d)
                    ? <span className="suggest__ok">✓ Using this date</span>
                    : <button type="button" className="btn btn--ghost" onClick={() => useSuggestion(d)}>Use this date</button>}
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn--ghost" onClick={() => setDismissed(true)}>None of these are right</button>
          </section>
        )}
      </div>

      <div className="panel stack">
        <Select label="Course" name="courseId" value={courseId} onChange={(ev) => setCourseId(ev.target.value)} error={e.courseId} required>
          <option value="">Choose a course…</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.name} (${c.code})` : c.name}</option>)}
        </Select>

        <Field
          label="Title"
          name="title"
          value={title}
          onChange={(ev) => { setTitle(ev.target.value); setTouched((x) => ({ ...x, title: true })); }}
          maxLength={150}
          hint="A short name, like Quiz 3 or Room changed."
          error={e.title}
          required
        />

        {type === "deadline" && (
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
            {passed && <p className="field__error" role="status">That date has already passed. Is the year right?</p>}
          </>
        )}

        {type === "material" && (
          <Field
            label="Link"
            name="url"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            value={url}
            onChange={(ev) => { setUrl(ev.target.value); setTouched((x) => ({ ...x, url: true })); }}
            hint="A web link. Or leave this empty and keep a note in the message box above."
            error={e.url}
          />
        )}
      </div>

      <SubmitButton pendingLabel="Saving…">Save item</SubmitButton>
      <Link href={`/spaces/${classId}/courses`} className="btn btn--ghost btn--block">Cancel</Link>
    </form>
  );
}
