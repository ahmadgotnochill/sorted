import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/permissions";
import { formatInviteCode } from "@/lib/invite";
import Stamp from "@/components/Stamp";
import ShareInvite from "@/components/ShareInvite";

export async function generateMetadata({ params }) {
  const { classSpace } = await requireMember((await params).classId);
  return { title: classSpace.name };
}

export default async function ClassPage({ params }) {
  const { classId } = await params;
  const { user, classSpace, role } = await requireMember(classId);

  // Members are listed by display name only. Emails are never sent to other members (privacy requirement).
  const { data, error } = await db()
    .from("class_members")
    .select("role, profiles(display_name)")
    .eq("class_id", classId)
    .order("joined_at");
  if (error) throw new Error("Could not load members.");
  const members = data ?? [];
  const formatted = formatInviteCode(classSpace.invite_code);

  return (
    <main id="main" className="main main--tabs wrap">
      <Link href="/spaces" className="back-link">Your classes</Link>
      <h1>{classSpace.name}</h1>
      {role === "admin" && <Stamp kind="ink">Class rep</Stamp>}

      <section className="section" aria-labelledby="invite-h">
        <h2 id="invite-h" className="section__title">Invite classmates</h2>
        <div className="ticket">
          <span className="muted">Invite code</span>
          <p className="ticket__code" aria-label={`Invite code ${formatted.split("").join(" ")}`}>{formatted}</p>
          <ShareInvite code={classSpace.invite_code} formatted={formatted} className={classSpace.name} />
        </div>
        <p className="muted" style={{ marginTop: "var(--space-3)" }}>Any member can share this code, so the class doesn't depend on one person.</p>
      </section>

      <section className="section" aria-labelledby="week-h">
        <h2 id="week-h" className="section__title">Coming up</h2>
        <div className="empty">
          <h2>Nothing pinned yet</h2>
          <p>Deadlines, notices and study material will appear here once the class starts adding them.</p>
          <div className="stamps"><Stamp kind="deadline">Deadline</Stamp><Stamp kind="notice">Notice</Stamp><Stamp kind="study">Study</Stamp></div>
        </div>
      </section>

      <section className="section" aria-labelledby="members-h">
        <h2 id="members-h" className="section__title">Members <span>{members.length}</span></h2>
        <ul className="entries">
          {members.map((m, i) => (
            <li key={i} className="entry">
              <span>{m.profiles?.display_name ?? "Unknown"}</span>
              {m.role === "admin" && <Stamp kind="ink">Class rep</Stamp>}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
