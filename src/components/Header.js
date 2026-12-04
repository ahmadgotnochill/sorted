import Link from "next/link";
import { getSession } from "@/lib/session";
import { logout } from "@/app/actions/auth";

// Server component: reads the login cookie and shows the name + log out button only when logged in.
export default async function Header() {
  const session = await getSession();
  return (
    <header className="topbar wrap">
      <Link href={session ? "/spaces" : "/"} className="brand">Sorted</Link>
      {session && (
        <div className="topbar__user">
          <span className="topbar__name">{session.name}</span>
          <form action={logout}>
            <button type="submit" className="btn btn--ghost">Log out</button>
          </form>
        </div>
      )}
    </header>
  );
}
