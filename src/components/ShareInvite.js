"use client";
import { useEffect, useState } from "react";

// Copy / share buttons for the invite. Runs in the browser because it needs the clipboard and Web Share API.
export default function ShareInvite({ code, formatted, className }) {
  const [status, setStatus] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && !!navigator.share), []);

  const link = () => `${window.location.origin}/join/${code}`;
  async function copy(text, message) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(message);
    } catch {
      setStatus("Couldn't copy. Select the code and copy it by hand.");
    }
  }
  async function share() {
    try {
      await navigator.share({ title: `Join ${className} on Sorted`, text: `Join ${className} on Sorted. Invite code: ${formatted}`, url: link() });
    } catch { /* person closed the share sheet: nothing to do */ }
  }

  return (
    <>
      <div className="btn-row">
        {canShare && <button type="button" className="btn" onClick={share}>Share</button>}
        <button type="button" className={canShare ? "btn btn--ghost" : "btn"} onClick={() => copy(formatted, "Code copied")}>Copy code</button>
        <button type="button" className="btn btn--ghost" onClick={() => copy(link(), "Invite link copied")}>Copy link</button>
      </div>
      <p className="muted" role="status" aria-live="polite" style={{ margin: "var(--space-2) 0 0", minHeight: "1.5rem" }}>{status}</p>
    </>
  );
}
