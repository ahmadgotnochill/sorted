import Link from "next/link";
import { db } from "@/lib/supabase";
import { requireUser } from "@/lib/session";
import Stamp from "@/components/Stamp";
import { CreateClassForm, JoinClassForm } from "@/components/SpaceForms";

export const metadata = { title: "Your classes" };

export default async function SpacesPage() {
  const user = await requireUser(); // every protected page checks for itself; never rely on a parent layout alone

  // Only rows where user_id is THIS user: you can only ever list your own classes.
  const { data, error } = await db()
    .from("class_members")
    .select("role, joined_at, class_spaces(id, name)")
    .eq("user_id", user.userId)
    .order("joined_at", { ascending: false });
  if (error) throw new Error("Could not load classes.");
  const memberships = (data ?? []).filter((m) => m.class_spaces);

  return (
    <main id="main" className="main wrap">
      <h1>Your classes</h1>

      {memberships.length === 0 ? (
        <div className="empty">
          <h2>Start with a class</h2>
          <p>Join with the invite code your class rep shared, or create a class yourself and share its code.</p>
        </div>
      ) : (
        <ul className="entries">
          {memberships.map(({ role, class_spaces: c }) => (
            <li key={c.id}>
              <Link href={`/spaces/${c.id}`} className="entry">
                <span className="entry__name">{c.name}</span>
                {role === "admin" && <Stamp kind="ink">Class rep</Stamp>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="section" aria-labelledby="join-h">
        <h2 id="join-h" className="section__title">Join with a code</h2>
        <JoinClassForm />
      </section>
      <section className="section" aria-labelledby="create-h">
        <h2 id="create-h" className="section__title">Create a class</h2>
        <CreateClassForm />
      </section>
    </main>
  );
}
