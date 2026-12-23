import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { listPersonal } from "@/lib/personal";
import { removePersonalEvent } from "@/app/actions/personal";
import PersonalForm from "@/components/PersonalForm";
import PersonalCard from "@/components/PersonalCard";

export const metadata = { title: "My private events" };

export default async function PersonalPage({ params }) {
  const { classId } = await params;
  const { user } = await requireMember(classId);
  const events = await listPersonal(db(), user.userId);
  return (
    <main id="main" className="main main--tabs wrap">
      <Link href={`/spaces/${classId}/timeline`} className="back-link">Timeline</Link>
      <h1>My private events</h1>
      <p className="muted">Classmates can’t see these. They show in your timeline in all your classes and don’t count towards workload.</p>
      <PersonalForm classId={classId} />
      <section className="section">
        <h2 className="section__title">Your events <span>{events.length}</span></h2>
        {events.length === 0 ? <p className="muted">No private events yet. Add one above.</p> : (
          <ul className="entries">
            {events.map((ev) => (
              <PersonalCard key={ev.id} event={ev}>
                <details className="item__more">
                  <summary>Delete</summary>
                  <form action={removePersonalEvent}>
                    <input type="hidden" name="classId" value={classId} />
                    <input type="hidden" name="eventId" value={ev.id} />
                    <button type="submit" className="btn btn--ghost" aria-label={`Yes, delete ${ev.title}`}>Yes, delete it</button>
                  </form>
                </details>
              </PersonalCard>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
