import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase";
import { requireUser } from "@/lib/session";
import { normalizeInviteCode } from "@/lib/invite";
import { JoinClassForm } from "@/components/SpaceForms";

export const metadata = { title: "Join a class" };

// Opened from a shared invite link. Joining is a button press (a POST), not something a GET request does,
// so a link preview in WhatsApp can't accidentally add anyone to a class.
export default async function JoinPage({ params }) {
  const { code: raw } = await params;
  const user = await requireUser(`/join/${raw}`); // logged-out visitors log in, then come straight back here
  const code = normalizeInviteCode(raw);

  let classSpace = null;
  if (code) {
    const { data } = await db().from("class_spaces").select("id, name").eq("invite_code", code).maybeSingle();
    classSpace = data;
  }

  if (!classSpace) {
    return (
      <main id="main" className="main wrap stack">
        <h1>That invite link doesn't work</h1>
        <p>The code may have been copied incorrectly. Ask your class for a fresh link or code.</p>
        <Link href="/spaces" className="btn">Go to your classes</Link>
      </main>
    );
  }

  const { data: existing } = await db().from("class_members").select("role").eq("class_id", classSpace.id).eq("user_id", user.userId).maybeSingle();
  if (existing) redirect(`/spaces/${classSpace.id}`);

  return (
    <main id="main" className="main wrap stack">
      <h1>Join {classSpace.name}?</h1>
      <p>You'll see this class's deadlines, notices and study material.</p>
      <JoinClassForm code={code} />
    </main>
  );
}
