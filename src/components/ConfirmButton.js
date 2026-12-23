"use client";
import { useActionState } from "react";
import { confirmItem } from "@/app/actions/reviews";

// One-tap confirm. The page refreshes itself after the action (revalidatePath on the server),
// so the card flips from "Nobody has confirmed this yet" to "Confirmed by N".
export default function ConfirmButton({ classId, itemId, revision, title }) {
  const [state, action, pending] = useActionState(confirmItem, {});
  return (
    <form action={action} className="confirm">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="revision" value={revision} />
      <button type="submit" className="btn" disabled={pending} aria-busy={pending} aria-label={pending ? undefined : `Confirm: ${title}`}>
        {pending ? "Confirming…" : "Confirm"}
      </button>
      {state.error && <p className="field__error" role="alert">{state.error}</p>}
    </form>
  );
}
