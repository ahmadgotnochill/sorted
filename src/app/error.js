"use client"; // Next.js requires error boundaries to be client components

export default function ErrorPage({ reset }) {
  // We never show the raw error to the person: it can reveal internals. Details go to the server log.
  return (
    <main id="main" className="main wrap stack">
      <h1>Something went wrong</h1>
      <p>It's on our side, not yours. Try again, and if it keeps happening, come back in a few minutes.</p>
      <button type="button" className="btn" onClick={() => reset()}>Try again</button>
    </main>
  );
}
