import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { safeNext } from "@/lib/validation";
import { SignupForm } from "@/components/AuthForms";

export const metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }) {
  const next = safeNext((await searchParams).next);
  if (await getSession()) redirect(next);
  return (
    <main id="main" className="main wrap stack">
      <h1>Create your account</h1>
      <SignupForm next={next} />
    </main>
  );
}
