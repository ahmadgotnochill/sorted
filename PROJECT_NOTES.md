# Sorted: project notes

Living document. Update it at the end of every build step. Written to double as viva preparation.

## 1. The project in one paragraph
Sorted is a shared semester planner for university students. Class messages (deadlines, announcements, study links) normally get buried in WhatsApp; Sorted turns them into organised, shared, reminder-backed information that does not depend on one class representative (CR). Full requirements are in `Assignment1_Cue_Updated.docx`.

## 2. Status

| Step | Scope | State |
|---|---|---|
| 1 | Project scaffold, design system, database schema | Done |
| 2 | Login, class spaces, invite codes | Done |
| next | Courses inside a class space | Not started |
| next | Create items (Deadline / Announcement / Study Material) + date detection with chrono-node | Not started |
| next | Confirm / correct by other members; announcements feed; study-material library | Not started |
| next | Unified timeline + workload view; personal (private) events | Not started |
| next | Email reminders: GitHub Actions schedule, secret-protected route, Brevo, keep-alive | Not started |

The order of the "next" rows follows the proposal; renumber them to match your own plan.

Carry-overs for step 3 from the UI/UX review: a persistent "Add item" button (at least 44px tall), the paste-and-confirm screen (the app's real differentiator), and a usability test with ~5 classmates (time how long adding a deadline from a real WhatsApp message takes). Dark mode is deliberately not built yet; all colours are CSS variables in `tokens.css`, so adding it later is a one-file job.

## 3. Decisions log (the "why", for the viva)

| Decision | Reason |
|---|---|
| Next.js App Router, plain JavaScript | One language and one project for frontend and backend; no TypeScript to learn mid-semester. |
| Supabase accessed only from server code | The browser never receives a database key, so there is no way to query the database directly from a phone or the console. |
| RLS enabled, **no policies**, plus `REVOKE` from `anon`/`authenticated` | Second barrier. If the app code were ever bypassed, the public API still returns nothing. |
| Server uses the **secret key**, which bypasses RLS | Required by the "server-only" design. So permissions are enforced in code, in ONE place (`requireMember` in `src/lib/permissions.js`). This is the main risk to test in later steps. |
| Supabase Auth checks passwords; our own signed cookie keeps the login | Avoids storing tokens that need refreshing server-side. The cookie is a signed JWT (HS256, `jose`), httpOnly, SameSite=Lax, Secure in production, 30 days. |
| Sign-up uses `auth.admin.createUser` with `email_confirm: true` | Supabase's built-in email sender is very rate-limited on the free tier. Trade-off: emails are not verified (see Known limitations). |
| Profile row created in code, with rollback if it fails | Keeps the logic visible and testable rather than hidden in a database trigger. |
| Invite code: 8 chars from a 31-character alphabet (no I, L, O, 0, 1), `crypto.randomInt` | About 8.5 x 10^11 combinations; no look-alike characters when typed from WhatsApp; `Math.random` is not secure so it is not used. The DB also enforces the format with a CHECK constraint and a UNIQUE index. |
| Any member can see and share the invite code | Matches the proposal's goal that the class never depends on one person. |
| `/join/CODE` shows a confirm button (POST), not auto-join on GET | Link previews and bots fetch URLs; a GET must never change data. |
| Non-members get **404**, not 403 | Outsiders cannot even learn that a class id exists. |
| Members are listed by display name only | Email addresses are never sent to other members (privacy NFR). |
| Hand-written CSS, fonts via `@fontsource-variable` packages | No Tailwind or UI library (decision). Fonts are self-hosted by npm package: no request to Google, works offline, and builds without network access to Google Fonts. |
| `engines.node = 26.x` + `.nvmrc` | Matches your local Node v26.14.0 and Vercel's current default. Vercel reads `engines` from `package.json`. |

## 4. Architecture

```
Browser (HTML + small client components)
   |  form submit / page request
   v
Next.js on Vercel  ------------------------------------------------
   |  Server Components & Server Actions (all data access lives here)
   |    1. requireUser()   -> verifies the signed cookie (token.js)
   |    2. requireMember() -> checks class_members for (user, class)
   |    3. db()            -> Supabase client with SECRET key
   v
Supabase: Auth (passwords) + Postgres (RLS on, no policies)
```

Login: `login` action -> Supabase Auth `signInWithPassword` (throwaway client, publishable key) -> read `profiles.display_name` -> set the `sorted_session` cookie -> redirect.
Every protected page calls `requireUser()` / `requireMember()` itself. Layouts alone are not trusted, because Next.js does not re-run layouts on every in-app navigation.

## 5. File map

```
supabase/schema.sql          All tables, constraints, RLS, revokes. Run once in the Supabase SQL editor.
src/lib/env.js               requireEnv(): clear error when a key is missing
src/lib/supabase.js          db() (secret key) and authClient() (publishable key). "server-only"
src/lib/token.js             sign / verify the login JWT (pure, unit-tested)
src/lib/session.js           cookie create/read/destroy, requireUser()
src/lib/permissions.js       requireMember(): THE permission check
src/lib/invite.js            generate / normalise / format invite codes (unit-tested)
src/lib/validation.js        input checks, safeNext() open-redirect guard, isUuid() (unit-tested)
src/app/actions/auth.js      signup, login, logout (server actions)
src/app/actions/spaces.js    createClassSpace, joinClassSpace (server actions)
src/app/page.js              landing
src/app/login, signup        auth pages
src/app/spaces               "Your classes": list + join + create
src/app/spaces/[classId]     class page (invite ticket, members) + stub tabs: courses, timeline, workload
src/app/join/[code]          invite-link confirm page
src/app/api/health           {"ok":true} if the DB is reachable (later also the keep-alive target)
src/components               Header, TabBar, Field, forms, ShareInvite, Stamp, Icons
src/styles                   tokens.css (all design values), base.css (layout), components.css
tests/                       node:test unit tests (npm test)
```

## 6. Data model
`profiles` (1:1 with Supabase Auth users) -> `class_members` (many-to-many, composite primary key, role admin|member) <- `class_spaces` (unique invite_code).
Created now for later steps: `courses`, `items` (type deadline|announcement|material), `item_confirmations`, `personal_events`, `reminders_sent`.
Integrity highlights worth mentioning in the viva:
- `items` has a composite foreign key `(course_id, class_id) -> courses(id, class_id)`, so an item can never be filed under another class's course.
- `reminders_sent` has primary key `(item_id, user_id, kind)`, so "never send the same reminder twice" is guaranteed by the database, not just by code.
- A CHECK makes a deadline without a date impossible.

## 7. Security: requirement by requirement

| Requirement (proposal) | How it is met now |
|---|---|
| Users must authenticate | Supabase Auth + signed httpOnly cookie; every protected page re-checks. |
| Only access own class spaces / private events | `requireMember()` before any class data; list queries filter on the session's user id. |
| All data access server-side | Secret key only in server env vars (none start with `NEXT_PUBLIC_`); `server-only` import makes a client-side import a build error. |
| RLS enabled | On for all 8 tables, no policies, public roles revoked. |
| Input safety | Server-side validation; Supabase client sends parameterised requests (no string-built SQL); React escapes output. |
| Other | Security headers (nosniff, frame deny, referrer policy), generic login error, open-redirect guard, Next.js server-action Origin check. |

## 7b. Design system and the UI/UX review fixes
Direction: a paper planner. Palette: paper `#F6F0E4`, ink `#1F2A44`, margin red `#B03A26`, pen blue `#2F5DA8`, sage `#3F6B50`, highlighter `#F4C84A`. Fonts: Fraunces (headings) + Instrument Sans (body). Item types are rubber stamps with a text label, so colour is never the only signal.

| Review point | Fix applied |
|---|---|
| Ruled lines behind text | Content areas are solid paper; lines show only on the unwritten part of the page. |
| Stamp text too small / contrast | Stamp text is 12px; red and sage darkened (measured: red 4.26 -> 5.32, sage 4.32 -> 5.39 on paper; WCAG AA needs 4.5). |
| Margin line wastes phone width | Margin sits at 12px on phones, 28px from 640px up. |
| Touch targets under 44px | Everything tappable is at least 44px; checked in the browser test at 390px. |
| Tilted stamps look messy in bulk | Tilt is an opt-in class, used only on the landing page. |
| Persistent add button | Needs the Add item feature, so it is scheduled for step 3. |

## 8. Testing
Done in the build sandbox (Node 22, not 26):
- `npm test`: 17 unit tests (invite codes, validation, open-redirect guard, token signing/tampering/expiry/`alg:none`).
- `npm run build`: passes with no environment variables set.
- Route smoke test against `next start`: redirects for logged-out users, forged cookie rejected, bad class id 404, security headers.
- 35-check browser test (Chromium via Playwright) of the full flow: validation errors, signup, create class, join by typed code, join by invite link (including login-then-return), join twice, wrong password, duplicate email, 404 for non-members, tap-target sizes, no horizontal scroll at 360/390px, no console errors. It ran against a small **fake Supabase server** I wrote for the test, so it proves our flow logic, not Supabase itself.

NOT tested yet (needs your accounts): the real Supabase project, Node 26 specifically, Vercel deployment. That is what the Setup A smoke test (Part 6 of `SETUP_A.md`) covers.

## 9. Known limitations (be upfront about these in the viva)
1. **Emails are not verified.** Anyone can register with any address. Matters once reminders go out. Planned fix: verification link via Brevo before reminders are enabled.
2. **No rate limiting** on our login/join forms. Supabase Auth applies its own limits to password attempts; invite codes have ~8.5 x 10^11 possibilities and joining requires an account.
3. **Sessions are not revocable** before their 30-day expiry (stateless cookie). Acceptable here; a "sessions" table would fix it.
4. **Create-class is two inserts without a transaction**; a compensating delete handles failure. A Postgres function would make it atomic.
5. **Secret key bypasses RLS**, so a missing `requireMember()` call would expose data. Mitigation: one chokepoint, plus tests to add in later steps.
6. No maximum class size is enforced yet (target is ~100).
7. No dark mode.

## 10. Viva cheat sheet
- **Why Supabase if you use your own cookie?** Supabase gives us a hosted database and a proper password system (hashing, reset support later). We use it to check the password once; the cookie then proves identity.
- **If the secret key bypasses RLS, why enable RLS?** Defence in depth. If the public key leaked or someone called the API directly, RLS with no policies returns nothing.
- **How do you stop one class reading another's data?** Every class page/action calls `requireMember(classId)`, which looks for the (user, class) pair and 404s otherwise.
- **What stops a duplicate invite code?** UNIQUE index in the database; the app retries with a new code on error 23505.
- **What is a JWT and why is yours safe?** Signed JSON (HS256). The browser can read it but cannot alter it without the server secret; tampering fails verification (unit-tested).
- **CSRF?** SameSite=Lax cookie plus Next.js server actions validating the request Origin.
- **XSS / SQL injection?** React escapes output; the Supabase client sends structured requests, never concatenated SQL.
- **Why not just a GET link that joins?** GET must not change data; link-preview bots would join people.
- **Why self-host fonts?** Privacy, speed and no external dependency at build time.
- **Why 404 instead of 403?** Don't confirm that a class exists.

## 11. Changelog
- **v0.2 (steps 1-2):** scaffold, design system, full schema, signup/login/logout, create/join class spaces, invite code + share, class page with members, tab shell, health route, unit tests.
