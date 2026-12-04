import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import Stamp from "@/components/Stamp";

export default async function Landing() {
  if (await getSession()) redirect("/spaces"); // logged-in people skip the pitch
  return (
    <main id="main" className="main wrap">
      <h1 className="display">Your class group chat, turned into a planner.</h1>
      <p className="lead">
        Deadlines, notices and study links get buried in WhatsApp. Sorted keeps each one in its place,
        so everyone in the class can find them, even when the class rep is away.
      </p>
      <div className="btn-row" style={{ marginBottom: "var(--space-6)" }}>
        <Link href="/signup" className="btn">Create account</Link>
        <Link href="/login" className="btn btn--ghost">Log in</Link>
      </div>

      <h2 className="section__title">Three kinds of message</h2>
      <ul className="kinds">
        <li><Stamp kind="deadline" tilt>Deadline</Stamp><span>Quizzes, assignments, midterms and vivas, always with a date.</span></li>
        <li><Stamp kind="notice">Notice</Stamp><span>Class cancelled, room changed, anything said in class.</span></li>
        <li><Stamp kind="study" tilt>Study</Stamp><span>Links and short notes, kept with their course instead of in old chats.</span></li>
      </ul>
    </main>
  );
}
