# Sorted: project notes

Living document. Update it at the end of every build step. Written to double as viva preparation.

## 1. The project in one paragraph
Sorted is a shared semester planner for university students. Class messages (deadlines, announcements, study links) normally get buried in WhatsApp; Sorted turns them into organised, shared, reminder-backed information that does not depend on one class representative (CR). Full requirements are in `Assignment1_Cue_Updated.docx`.

## 2. Status

| Step | Scope | State |
|---|---|---|
| 1 | Project scaffold, design system, database schema | Done |
| 2 | Login, class spaces, invite codes | Done |
| 3 | Courses inside a class space; create items (Deadline / Announcement / Study Material, link or text note) with the paste-and-confirm flow and chrono-node date detection; persistent "Add item" button | Done (see section 8 for what was and was not tested) |
| 4 | Unified timeline (filter by type and course); any member confirms (one tap) or corrects an item, with the edit recorded; "confirmed by N" on every item, unconfirmed items highlighted | Done. **Needs `supabase/step4.sql` run once** (see sections 6 and 8) |
| 5 | Workload view: a heat strip of weeks across all courses, heavy weeks (3+ deadlines) circled, tap a week to see its items by course | Built; no SQL. **`next build` and the live site still to be checked** (see section 8) |
| 6 | Announcements feed (Notices tab); per-course study-material list with All / Links / Text notes | Built; live site not yet checked |
| 7 | Private events, visible only to their owner | Built; no SQL; live site not yet checked |
| next | Email reminders: GitHub Actions schedule, secret-protected route, Brevo, keep-alive | Not started |

The order of the "next" rows follows the proposal; renumber them to match your own plan.

Carry-overs from the UI/UX review: the persistent "Add item" button and the paste-and-confirm screen are now built (step 3). Still to do: a usability test with ~5 classmates (time how long adding a deadline from a real WhatsApp message takes; this needs real people, so it cannot be done by code). Dark mode is deliberately not built yet; all colours are CSS variables in `tokens.css`, so adding it later is a one-file job.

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
| Date detection runs in the **browser**, saving is decided by the **server** | Detection is only a suggestion, so it needs no secrets and gives an instant result on a slow mobile connection. The server re-validates every field on save, because browser input can be forged. |
| chrono-node with the **British English parser** (`chrono-node/en`, `GB`) | Pakistani classmates write 10/12/2026 meaning 10 December. The default parser reads it as 12 October, which would silently suggest a wrong deadline. Importing only the English build keeps the download at about 16 KB gzipped (all languages would be far larger). |
| The date is a **suggestion the person must confirm** (button), never auto-filled | Matches the requirement and keeps wrong guesses from being saved unnoticed. The screen also reads the chosen date back in words ("Fri 11 Dec 2026, 2:00 pm") so a dd/mm mix-up is visible. |
| WhatsApp prefixes like `[05/12/2026, 3:05 PM] Ali:` are stripped before detection | Otherwise the time the message was SENT is suggested as the deadline (found while probing chrono, covered by a unit test). |
| A lone time with no date ("be there at 2pm") is not suggested; a time right after a date ("10/12/2026 by 11:59 pm") is joined to it | chrono returns these as two matches. Guessing which day a lone time means would be inventing data. |
| Deadlines are stored as an exact moment (UTC, `timestamptz`); the browser sends its IANA time zone (e.g. `Asia/Karachi`) and the server converts | Vercel's servers run on UTC, so the server cannot know what "2 pm" means to a student. Conversion is hand-written with `Intl` (`wallTimeToUtc`) and unit-tested, including daylight saving. Dates are displayed in the viewer's own zone by a small client component (`LocalTime`). |
| A deadline with no time is saved as 23:59 that day, with `due_has_time = false` | The column must hold a moment; end-of-day is the natural reading of "due Friday". The flag lets the UI show just the date and lets reminders treat it correctly later. |
| Only deadlines carry a date; announcements and study material do not | Keeps step 3 small. The schema already allows a date on any item, so a later step can add one to announcements. |
| Study material is a link **or** a note (at least one), no file uploads | Free-tier storage and malware risk. Links are accepted only if `http`/`https` (`safeUrl`), checked on save AND again on display, so a `javascript:` link can never become clickable. Links open with `rel="noopener noreferrer"`. |
| Course names are compared ignoring case in code, with the database UNIQUE rule as a backstop | The database treats "Algorithms" and "algorithms" as different; people would call that a duplicate. No SQL change was needed. |
| The "Add item" button lives in the class **layout** (`[classId]/layout.js`) | One place, so it is on every tab. It hides itself on the Add page and, on a course page, pre-selects that course (the id is validated against this class's courses on the server). |
| "Confirmed by N" counts classmates other than whoever wrote the **current version** | If the poster counted, "confirmed by 1" would mean nothing. The author of the current version is the original poster until someone corrects it, then the corrector (so after a correction the original poster CAN confirm). A person can confirm an item once. |
| Correcting an item **clears its confirmations** | People confirmed the OLD details; leaving "confirmed by 3" on changed details would be misleading. The change history keeps the before/after so nothing is lost. The corrector does not count as a confirmer of their own correction. |
| Confirm and correct are **database functions** (`confirm_item`, `correct_item`), called by the server after `requireMember()` | A correction is three writes (update the item, record the history, clear the confirmations) that must succeed or fail together; separate calls from the app could half-finish. The functions also lock the item row, so a confirm and a correction at the same moment cannot leave a stale confirmation behind (tested with two real database sessions). The "what changed" record is computed by the database, never trusted from the caller. |
| Every item has a **`revision` number**; confirm and correct carry the revision the person was looking at | If two people correct at once, or someone confirms a version that was just corrected, the late one gets a clear message instead of silently overwriting or confirming details they never saw. Their typed text stays in the form. |
| Functions are callable **only by `service_role`** (`revoke ... from public, anon, authenticated`) | Row-level security does NOT protect functions, and Supabase gives new functions to everyone by default. Without the revoke, anyone with the public key could call `/rpc/correct_item`. Tested: both the public key and no key are refused. |
| The timeline is **two lists, each in date order**: deadlines by due date (grouped by day), then notices and study material by date posted | A deadline's date means "when it is due", a notice's date means "when it was posted"; sorting them into one stream would put all old notices before all upcoming deadlines. Past deadlines are tucked into a closed section. |
| Day grouping and "already passed" are computed **in the browser** | Which day 2 am falls on, and whether a deadline has passed, depends on the viewer's time zone; the server runs on UTC. The page shows "Building your timeline…" for a moment, then the list (rendering it on the server too would disagree with the browser). Filtering is done by the **server** from `?type=` and `?course=`, so filtered views can be bookmarked and the back button works. |
| An untouched date keeps its **exact stored moment** when someone corrects another field | The form shows the stored time as the viewer's clock reads it; converting that back could shift it by hours if the viewer's time zone differs from the author's, recording a change nobody made. The form tells the server the date/time it first showed, and the server keeps the original instant if they are unchanged (tested from a Los Angeles browser on a Karachi deadline). |
| `item_confirmations.kind` stays `'confirm'` only; the `'correct'` value in the step 1 schema is unused | Corrections are recorded in the richer `item_edits` table (before/after, note). The old column value is harmless and can be removed later. |
| `engines.node = 26.x` + `.nvmrc` | Matches your local Node v26.14.0 and Vercel's current default. Vercel reads `engines` from `package.json`. |
| Workload weeks are **worked out from the data**, not from semester dates | The database has no semester start or end. The strip starts at the earliest of (this week, first deadline, class space created), at most 26 weeks back, and runs to the last deadline, always at least 8 weeks ahead; 16 to 52 weeks in all. Weeks are labelled by their Monday's date, not "Week 7", because a class space may be created mid-semester and a number would then be wrong. No SQL needed. |
| Weeks run **Monday to Sunday**, on the viewer's clock | A deadline at 1 am on Monday in Karachi is still Sunday in UTC; grouping in the browser (as the timeline does) puts it in the right week. |
| Heavy = **3 or more deadlines** in one week, all courses together (`HEAVY_AT`) | One constant, so it is easy to change and to test. Only deadlines count; notices and study material are not work that is due. |
| The strip **wraps** onto several rows instead of scrolling sideways | The whole semester is visible at once on a 360px phone and every week stays at least 44px wide. |
| Heavy weeks are shown three ways: highlighter fill, dark border and a red pen circle (plus the number) | Colour is never the only signal; screen readers hear "heavy week". |
| No chart library | CSS grid for the strip and one inline SVG path for the circle. Real `<button>` elements give keyboard and screen-reader support for free. |

Steps 6 and 7:

| Decision | Reason |
|---|---|
| Feed and material list reuse `items` and `ItemCard` | No new types or tables. An item with both a link and a note appears under both filters. |
| Private events belong to a **user**, not a class | A shift is the same in every class; the `personal_events` table (step 1) already works this way. |
| All `personal_events` queries live in `lib/personal.js`, filtered by the session's user id | One place to check. The secret key bypasses RLS, so this filter is the protection against other members (a test fails if another file queries the table). |
| Private events are hidden when a timeline filter is on; finished ones leave the timeline | They have no type or course. They stay on "My private events" until deleted. |
| An end time earlier than the start means next day | Covers overnight shifts. |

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
src/lib/itemTypes.js         the three item types, one list used everywhere
src/lib/messageParse.js      pasted message -> suggested date / link / type / title; chrono-node lives here (unit-tested)
src/lib/items.js             validateItem(), wallTimeToUtc() time-zone conversion, safeUrl(), describeWhen() (unit-tested)
src/lib/courses.js           checkCourse(), duplicate check (unit-tested)
src/lib/trust.js             trustState(): who confirmed, can this viewer confirm, is it unconfirmed (unit-tested)
src/lib/timeline.js          filters from the address, day grouping, past/upcoming/posted split (unit-tested)
src/lib/history.js           turns a stored edit into a readable list (unit-tested)
src/lib/corrections.js       revision/note checks, database result -> message mapping (unit-tested)
src/lib/workload.js          week grouping (Monday start), heavy-week rule, strip range, headline sentence (unit-tested)
src/lib/itemQueries.js       the one SELECT for items (with named profile links), loadItems / loadItem (server-only)
src/app/actions/auth.js      signup, login, logout (server actions)
src/app/actions/spaces.js    createClassSpace, joinClassSpace (server actions)
src/app/actions/courses.js   addCourse (server action, requireMember first)
src/app/actions/items.js     createItem (server action, requireMember first, re-validates everything)
src/app/actions/reviews.js   confirmItem, correctItem (server actions, requireMember first, call the database functions)
src/app/page.js              landing
src/app/login, signup        auth pages
src/app/spaces               "Your classes": list + join + create
src/app/spaces/[classId]     class page (invite ticket, members) + tabs for timeline and workload
src/app/spaces/[classId]/courses            course list + add-course form
src/app/spaces/[classId]/courses/[courseId] one course: its items grouped by type
src/app/spaces/[classId]/add                the paste-and-confirm screen
src/app/spaces/[classId]/timeline           the unified timeline with type and course filters
src/app/spaces/[classId]/workload           the heat strip of weeks and the chosen week's deadlines
src/app/spaces/[classId]/items/[itemId]     one item: confirmations, change history, correction form
supabase/step4.sql                          step 4 migration (run once in the SQL Editor; safe to run again)
src/app/join/[code]          invite-link confirm page
src/app/api/health           {"ok":true} if the DB is reachable (later also the keep-alive target)
src/components               Header, TabBar, Field, forms, ShareInvite, Stamp, Icons
                             step 3: AddItemForm (paste-and-confirm), AddCourseForm, AddItemButton (persistent),
                             FormControls (TextArea, Select), ItemList, LocalTime
                             step 4: ItemCard (shared), ConfirmButton, TimelineList, TimelineFilters, ChangeLog, CorrectItemForm
                             step 5: WorkloadView (ComingSoon is no longer used and can be deleted)
src/styles                   tokens.css (all design values), base.css (layout), components.css
tests/                       node:test unit tests (npm test)
```

Added in steps 6 and 7: `lib/personal.js`, `lib/material.js`, `actions/personal.js`, `PersonalForm`, `PersonalCard`, pages `[classId]/announcements`, `[classId]/personal`, `[classId]/courses/[courseId]/material`, `tests/personal.test.mjs`.

## 6. Data model
`profiles` (1:1 with Supabase Auth users) -> `class_members` (many-to-many, composite primary key, role admin|member) <- `class_spaces` (unique invite_code).
Created now for later steps: `courses`, `items` (type deadline|announcement|material), `item_confirmations`, `personal_events`, `reminders_sent`.
Step 3 needed **no SQL change**: `courses` and `items` were created in step 1, and are now used.
**Step 4 needs SQL** (`supabase/step4.sql`, run once, additive, safe to re-run): `items` gains `revision` (starts at 1) and `last_edited_by`; a new table `item_edits` (one row per correction: before/after as JSON, who, when, optional note; unique per item and revision); and the functions `confirm_item` and `correct_item`. `item_edits` has RLS on with no policies like every table. `schema.sql` is unchanged: a fresh project runs `schema.sql` and then `step4.sql`.
Integrity highlights worth mentioning in the viva:
- `item_edits` has `unique (item_id, revision)` and a CHECK that `changes` is a non-empty JSON object, so an empty or duplicated history entry is impossible.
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
| Only members add or read class data (step 3) | `addCourse` and `createItem` call `requireMember(classId)` before anything else; every course/item page does too. A course id from another class gives 404 (queries filter on BOTH course id and class id), and `createItem` re-checks the course belongs to the class (the database's composite foreign key is the backstop). |
| Confirm/correct (step 4) | `confirmItem` and `correctItem` call `requireMember(classId)` first. The database functions re-check that the item belongs to that class (an item id from another class is "not found"), take the person's id from the server session (never from the form), and read the item's type from the database (a form cannot change it). The functions are executable only by `service_role`; the browser test proves the public key and no key are both refused, for the functions and for `item_edits`/`item_confirmations`. |
| Input safety | Server-side validation; Supabase client sends parameterised requests (no string-built SQL); React escapes output (a title like `<img onerror=...>` is shown as text, tested in the browser); links must be http(s). |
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
| Persistent add button | Built in step 3: a 48px pill fixed above the phone tab bar on every class tab (measured in the browser test). |

## 8. Testing
Done in the build sandbox (Node 22, not 26):
- `npm test`: 17 unit tests (invite codes, validation, open-redirect guard, token signing/tampering/expiry/`alg:none`).
- `npm run build`: passes with no environment variables set.
- Route smoke test against `next start`: redirects for logged-out users, forged cookie rejected, bad class id 404, security headers.
- 35-check browser test (Chromium via Playwright) of the full flow: validation errors, signup, create class, join by typed code, join by invite link (including login-then-return), join twice, wrong password, duplicate email, 404 for non-members, tap-target sizes, no horizontal scroll at 360/390px, no console errors. It ran against a small **fake Supabase server** I wrote for the test, so it proves our flow logic, not Supabase itself.

### Step 5 testing
The build sandbox had **no access to the npm registry** this time, so the project's dependencies could not be installed.
- Unit tests: **15 new** in `tests/workload.test.mjs` (Monday start, ranges across months and years, time-zone week boundary, heavy threshold, course grouping, unconfirmed count, current/past, empty class, strip limits, headline). With the timeline and trust tests they pass under UTC, Asia/Karachi and America/Los_Angeles. Whole suite here: 63 pass; `messageParse` and `token` could not load (their libraries were missing). Expected on your machine: **83 pass**.
- Browser check: the real `WorkloadView` and CSS, compiled with esbuild and React, with `Link` and the confirm action **replaced by stand-ins** and made-up data (Chromium, Karachi, clock fixed to Wed 9 Dec 2026). At 360, 390 and 1000px: no sideways scroll, no tap target under 44px, no clipped dates, no console errors; tapping and keyboard-selecting weeks works; the chosen week stays chosen after confirming; the empty class looks right. Fallback fonts were used.
- **NOT tested:** `npm run build`, the workload page inside Next.js, the real confirm action from this screen, real Supabase data, Vercel, real phones.

### Step 4 testing
This time the database was **real**: PostgreSQL 16 plus the real PostgREST (the API layer Supabase uses), with your `schema.sql` and `step4.sql` loaded, Supabase's default privileges emulated, and the app talking to it through supabase-js. (Step 3's embed bug slipped through because I had used a hand-made fake; a real database would have caught it.)
- `npm test`: **68 unit tests** (43 before + 25 new: trust rules, timeline grouping and filters including time zones and the day boundary, history formatting, revision/note checks, message mapping, `isoToWall` round trips). Run under three system time zones: all pass.
- SQL rule test (`confirm_item`/`correct_item`, run as `service_role`): author cannot confirm own post; double confirm harmless; wrong class = not found; stale revision refused; no-op correction writes nothing; a real correction records only the changed fields with before/after, bumps the revision, clears confirmations; the corrector cannot confirm but the original poster can; a failed correction rolls back completely (no half-written history). `step4.sql` run twice: safe.
- Concurrency test with two real database sessions: a confirm that arrives while a correction is in progress waits, then is told "stale"; zero stale confirmations remain.
- 68-check browser test (Chromium, 390px phone, Karachi time zone, clock fixed to Sat 5 Dec 2026) with four people: timeline counts, day grouping, ordering, closed past section, highlighted unconfirmed items, filters (type, course, both, none, forged values), one-tap confirm (and the page summary dropping), confirming a just-corrected version refused, prefilled correction form, no-change refused, history before/after with note, confirmations cleared, corrector cannot confirm / poster can, two people correcting at once (second told to reload, text kept), a date-only deadline edited from a Los Angeles browser not moving, `javascript:` link refused, HTML in a title shown as text, 404 for non-members and other classes' items, public key refused on the functions and tables, every tappable control 44px+, no sideways scroll at 360/390px, no console errors. Also a 6-check regression of step 3's add-course and paste-and-confirm flows.
- NOT tested: your real Supabase project (run `step4.sql` there, then smoke-test), Node 26, Vercel, real phones.

### Step 3 testing
Done in the build sandbox (Node 22, not 26):
- `npm test`: **43 unit tests** (17 from before + 26 new: WhatsApp prefix stripping, date detection incl. dd/mm and "next Friday", time joining, no-date cases, link finding, type and title suggestions, time-zone conversion incl. daylight saving, item and course validation, `safeUrl` rejecting `javascript:`). Run under three system time zones (UTC, Asia/Karachi, America/Los_Angeles): all pass.
- `npm run build`: passes with no environment variables set; the three new routes appear as dynamic routes.
- 52-check browser test (Chromium via Playwright, 390px phone viewport, browser time zone set to Asia/Karachi, clock fixed to Sat 5 Dec 2026) against `next start` and a **fake Supabase server I wrote** (so it proves our flow logic, not Supabase itself). It covers: add/list courses, duplicate rejection, Add button on every tab and at least 44px, the full paste -> suggestion -> confirm -> edit -> save flow for all three types, the stored UTC value (2 pm Karachi = 09:00Z), date-only deadlines, the past-date warning, `javascript:` link refused, HTML in titles shown as text, a forged course id from another class refused, 404 for non-members and for another class's course id, logged-out redirect, every tappable control at least 44px, no sideways scroll at 360/390px, no console errors.
- One CSS bug found by looking at the screenshot and fixed: stamps inside section headings had turned grey.

NOT tested in step 3: the real Supabase project, Node 26, Vercel, a real phone's date picker, and real classmates' messages (see "usability test" in section 2). **Bug found in the first real-Supabase run (fixed in v0.3.1):** the course page read the author with `profiles(display_name)`, but `items` reaches `profiles` two ways (directly via `created_by`, and indirectly through the `item_confirmations` junction table), so real PostgREST rejected it as ambiguous ("Could not load items"). Fix: name the link, `profiles!created_by(display_name)`. My fake server had accepted the ambiguous form; it now rejects it like the real one. Lesson for the viva and later steps: any embed from `items` to `profiles` must name the foreign key column.

Step 1-2 testing, kept for reference. NOT tested at that time (needs your accounts): the real Supabase project, Node 26 specifically, Vercel deployment. That is what the Setup A smoke test (Part 6 of `SETUP_A.md`) covers.

## 9. Known limitations (be upfront about these in the viva)
1. **Emails are not verified.** Anyone can register with any address. Matters once reminders go out. Planned fix: verification link via Brevo before reminders are enabled.
2. **No rate limiting** on our login/join forms. Supabase Auth applies its own limits to password attempts; invite codes have ~8.5 x 10^11 possibilities and joining requires an account.
3. **Sessions are not revocable** before their 30-day expiry (stateless cookie). Acceptable here; a "sessions" table would fix it.
4. **Create-class is two inserts without a transaction**; a compensating delete handles failure. A Postgres function would make it atomic.
5. **Secret key bypasses RLS**, so a missing `requireMember()` call would expose data. Mitigation: one chokepoint, plus tests to add in later steps.
6. No maximum class size is enforced yet (target is ~100).
7. No dark mode.
8. **Step 3 limits:** courses and items cannot yet be edited or deleted (items can now be corrected, see step 4, but not deleted; courses cannot be renamed or removed); any member can add a course; no limit on how many courses or items a class can hold.
9. **Date detection is English only.** "Kal" or "parson" (Roman Urdu), Urdu script, or dates inside images/screenshots are not understood. The person then types the date, which always works. chrono can also misread numbers ("Room 204 at 3"), which is why nothing is saved without confirmation.
10. **Time zone comes from the browser.** If someone's device clock or zone is wrong, their deadlines are off by that amount. A date-only deadline is saved as 23:59 in the creator's zone; classmates in a different zone could see the neighbouring day.
11. The native date picker shows dd/mm or mm/dd depending on the phone's settings. The "Saving as Fri 11 Dec 2026" line under it is there to catch a mix-up.
12. The pasted message is saved as typed, including any sender name. Names of people other than the app's users can therefore end up in item text; acceptable for a class tool, worth a sentence in the privacy discussion.
13. The "Coming up" box on the class page is still the empty placeholder; the next deadlines now live on the Timeline tab and could be shown there later.
14. **Step 4 limits:** confirmations cannot be withdrawn; there is no one-click "restore the earlier version" (the history shows the old values, so anyone can correct it back); any member can correct any item (accountability comes from the visible history, not from permissions); the timeline loads at most 500 items per class; filtering is by type and course only (there is no "unconfirmed only" filter yet).
15. The timeline shows "Building your timeline…" for a moment on each load, because grouping by day needs the browser's time zone.
16. Confirmations are cleared on every correction even for a trivial one (a typo in the title), so classmates may be asked to confirm again. A deliberate, simple rule.
17. **Step 5 limits:** there are no real semester dates, so empty weeks before the class started using the app may show, and an old class space used for a second semester would still show last semester (up to a year). Every deadline counts as 1, whether it is a small quiz or a final exam. Deadlines older than 26 weeks or beyond the 52-week window are only counted in a line under the strip. The chosen week is forgotten when you leave the page (it goes back to this week). Like the timeline, at most 500 deadlines are loaded.

18. **Steps 6-7 limits:** private events cannot be edited (delete and add again), do not repeat weekly, and at most 500 are loaded. The privacy test uses an in-memory stand-in database, so it proves our query logic, not real Supabase; do the two-account check on the live site.

## 10. Viva cheat sheet
- **How are private events kept private?** The page and actions call `requireMember()`, take the user id from the signed cookie, and every query filters on it. RLS with no policies blocks the public API.
- **Does RLS alone stop another member?** No. Our server uses the secret key, which bypasses RLS, so the `user_id` filter in `lib/personal.js` is what does it.
- **Can someone delete my event by guessing its id?** No: delete needs both the id and their own user id to match.
- **Why are they not in workload counts?** Workload only loads class `items`; private events are a different table.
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
- **How does the date detection work, and why can it be wrong?** chrono-node is a rule-based parser (not AI): it matches patterns such as "Friday at 2pm" or "10/12/2026" against a reference date (today) and returns the date plus which parts were stated versus guessed. It can misread numbers or miss non-English words, so it only SUGGESTS: the person presses "Use this date" or types their own, sees it read back in words, and the server validates again.
- **Why run chrono in the browser and not on the server?** It handles no secrets, it is instant on a slow connection, and it knows the phone's own clock and zone. Trust is not affected, because the server never trusts the suggestion; it validates the final fields.
- **Why store dates in UTC but ask the browser for the time zone?** `timestamptz` stores one exact moment, which sorts and compares correctly and suits reminders later. Servers run on UTC, so only the browser knows the student's zone; the server turns "11 Dec, 14:00 Karachi" into 09:00Z (tested, including daylight saving).
- **dd/mm vs mm/dd?** The British parser is chosen because 10/12/2026 means 10 December here; the default US parser would suggest 12 October.
- **How do you stop someone adding an item to a class they are not in, or filing it under another class's course?** `createItem` calls `requireMember` first (404 otherwise), then checks the course belongs to that class; the database has a composite foreign key as a second barrier (and the browser test tries a forged course id).
- **Could someone store a malicious link?** Only http/https links pass `safeUrl`; `javascript:` and `data:` are rejected on save and again before rendering, and links open with `noopener noreferrer`.
- **Why no file uploads?** Storage limits on the free tier and the risk of hosting malware; links to Drive or a note cover the need.
- **What does "confirmed" mean, and why can't I confirm my own post?** Another member checked the current details. If the poster could vouch for their own message, one person could make anything look verified.
- **What happens to confirmations when someone corrects an item?** They are cleared, because people confirmed the old details. The correction is recorded (who, when, before/after, a note) so the class can see what changed, and the original poster can confirm the corrected version.
- **Why database functions for confirm and correct?** A correction is three writes that must happen together or not at all. A function runs them in one transaction and locks the item, so two people acting at the same moment cannot corrupt it. It also works out "what changed" itself instead of trusting the app.
- **What stops two people overwriting each other?** The revision number. The form sends the revision it was looking at; if the item has moved on, the database says "stale" and the person is told to reload, with their text kept. This is called optimistic concurrency.
- **Functions are not covered by RLS. Can anyone call them?** Not once `step4.sql` has run: it revokes execute from `public`, `anon` and `authenticated` and grants it only to `service_role`. Supabase grants new functions to everyone by default, so this revoke is essential (and tested).
- **Why does the timeline group by day in the browser?** The server runs on UTC and does not know the student's time zone; 2 am Saturday in Karachi is still Friday in UTC. Filtering stays on the server (query string), which is bookmarkable.
- **How is the workload calculated?** Every deadline in the class is turned into a date on the viewer's clock, then into that week's Monday. Deadlines with the same Monday are counted and grouped by course. Three or more makes the week heavy.
- **Why is it a pure function?** `buildWorkload(items, { now, tz })` takes the clock and time zone as inputs, so a test can pretend it is any day in any city and always get the same answer.
- **Why does Sunday need care?** JavaScript numbers Sunday as 0. `(day + 6) % 7` gives the days since Monday, so Sunday goes back six days, not forward one.
- **Why count in the browser and not with SQL `GROUP BY`?** The database works in UTC and would put some early-morning deadlines in the wrong week. A class has dozens of items, so counting them in the browser costs nothing.
- **Why draw it by hand?** The strip is a list of buttons laid out with CSS grid; a chart library would add download size and make tap targets and accessibility harder to control.
- **How is this secured?** The page calls `requireMember()` before reading anything, loads only this class's deadlines, and confirming uses the same checked action as the timeline. No new tables, so no new RLS.
- **Is "3 deadlines = heavy" accurate?** It is a simple rule that is easy to explain. It ignores how big each task is; a weight per item would be the next improvement.
- **What would you improve first?** Delete and undo for items, semester dates and task weights for the workload view, reminders, and a real usability test of the paste flow with classmates.

## 11. Changelog
- **v0.7 (steps 6-7):** Notices tab (announcements, newest first); per-course study-material list with link/note filter; private events (add, delete, shown in own timeline with a distinct style, never in workload). 8 new tests (91 total). No SQL, no new dependencies.
- **v0.5.1:** fixed the workload strip ending at the current week when a class had a very old deadline (or nothing left due): old deadlines no longer stretch the strip backwards, and at least 8 weeks ahead are always shown.
- **v0.5 (step 5):** Workload view replaces the placeholder tab: wrapping heat strip of weeks across all courses, heavy weeks circled, current week marked "Now", past weeks muted, tap a week for its deadlines grouped by course with confirmation state and one-tap confirm; a sentence saying when the next heavy week is; empty states. New `lib/workload.js`, `WorkloadView`, two heat colour tokens, 15 unit tests (83 total). No database changes, no new dependencies.
- **v0.4 (step 4):** unified timeline (deadlines by day in the viewer's time zone, notices and study material newest first, past deadlines collapsed; filter by type and course through the address); item detail page; one-tap confirm; correct an item with a recorded history (before/after, who, when, note); "Confirmed by N" and highlighted unconfirmed items on the timeline, course page and detail page; revision-based protection against simultaneous edits; new SQL (`step4.sql`: `revision`, `last_edited_by`, `item_edits`, `confirm_item`, `correct_item`); shared `ItemCard`; 25 new unit tests (68 total); tested on a real PostgreSQL + PostgREST for the first time.
- **v0.3.1:** fixed the course page failing to list items (ambiguous `items` -> `profiles` embed, now `profiles!created_by`); the page now logs the real database error.
- **v0.3 (step 3):** courses (add + list, any member); course page with items grouped by type; items: Deadline, Announcement, Study material (link or note); paste-and-confirm screen with chrono-node date detection (British dd/mm reading), WhatsApp prefix stripping, link/type/title suggestions, explicit confirm, read-back in words, past-date warning; time-zone-safe storage (browser zone -> UTC on the server); persistent 48px "Add item" button on every class tab; 26 new unit tests (43 total); new dependency `chrono-node`; no database changes.
- **v0.2 (steps 1-2):** scaffold, design system, full schema, signup/login/logout, create/join class spaces, invite code + share, class page with members, tab shell, health route, unit tests.
