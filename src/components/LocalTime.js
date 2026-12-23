"use client";
import { useEffect, useState } from "react";

// Dates are stored as exact moments (UTC). The server runs on UTC, so it cannot know what "2 pm" means for YOU.
// Formatting happens here, in the browser, using the viewer's own time zone.
export default function LocalTime({ iso, dateOnly = false, timeOnly = false }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const options = timeOnly ? { hour: "numeric", minute: "2-digit", hour12: true } : { weekday: "short", day: "numeric", month: "short", year: "numeric", ...(dateOnly ? {} : { hour: "numeric", minute: "2-digit", hour12: true }) };
    setText(new Intl.DateTimeFormat("en-GB", options).format(new Date(iso)));
  }, [iso, dateOnly, timeOnly]);
  return <time dateTime={iso}>{text}</time>;
}
