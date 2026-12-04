import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="main wrap stack">
      <h1>We can't find that page</h1>
      <p>The link may be wrong, or you may not be a member of that class.</p>
      <Link href="/spaces" className="btn">Go to your classes</Link>
    </main>
  );
}
