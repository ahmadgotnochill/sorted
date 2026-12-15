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
| next | Confirm / correct by other members; announcements feed; study-material library | Not started |
| next | Unified timeline + workload view; personal (private) events | Not started |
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
src/lib/itemTypes.js         the three item types, one list used everywhere
src/lib/messageParse.js      pasted message -> suggested date / link / type / title; chrono-node lives here (unit-tested)
src/lib/items.js             validateItem(), wallTimeToUtc() time-zone conversion, safeUrl(), describeWhen() (unit-tested)
src/lib/courses.js           checkCourse(), duplicate check (unit-tested)
src/app/actions/auth.js      signup, login, logout (server actions)
src/app/actions/spaces.js    createClassSpace, joinClassSpace (server actions)
src/app/actions/courses.js   addCourse (server action, requireMember first)
src/app/actions/items.js     createItem (server action, requireMember first, re-validates everything)
src/app/page.js              landing
src/app/login, signup        auth pages
src/app/spaces               "Your classes": list + join + create
src/app/spaces/[classId]     class page (invite ticket, members) + stub tabs: timeline, workload
src/app/spaces/[classId]/courses            course list + add-course form
src/app/spaces/[classId]/courses/[courseId] one course: its items grouped by type
src/app/spaces/[classId]/add                the paste-and-confirm screen
src/app/join/[code]          invite-link confirm page
src/app/api/health           {"ok":true} if the DB is reachable (later also the keep-alive target)
src/components               Header, TabBar, Field, forms, ShareInvite, Stamp, Icons
                             step 3: AddItemForm (paste-and-confirm), AddCourseForm, AddItemButton (persistent),
                             FormControls (TextArea, Select), ItemList, LocalTime
src/styles                   tokens.css (all design values), base.css (layout), components.css
tests/                       node:test unit tests (npm test)
```

## 6. Data model
`profiles` (1:1 with Supabase Auth users) -> `class_members` (many-to-many, composite primary key, role admin|member) <- `class_spaces` (unique invite_code).
Created now for later steps: `courses`, `items` (type deadline|announcement|material), `item_confirmations`, `personal_events`, `reminders_sent`.
Step 3 needed **no SQL change**: `courses` and `items` were created in step 1, and are now used.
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
| Only members add or read class data (step 3) | `addCourse` and `createItem` call `requireMember(classId)` before anything else; every course/item page does too. A course id from another class gives 404 (queries filter on BOTH course id and class id), and `createItem` re-checks the course belongs to the class (the database's composite foreign key is the backstop). |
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
8. **Step 3 limits:** courses and items cannot yet be edited or deleted (the next step adds confirm/correct and editing); any member can add a course; no limit on how many courses or items a class can hold.
9. **Date detection is English only.** "Kal" or "parson" (Roman Urdu), Urdu script, or dates inside images/screenshots are not understood. The person then types the date, which always works. chrono can also misread numbers ("Room 204 at 3"), which is why nothing is saved without confirmation.
10. **Time zone comes from the browser.** If someone's device clock or zone is wrong, their deadlines are off by that amount. A date-only deadline is saved as 23:59 in the creator's zone; classmates in a different zone could see the neighbouring day.
11. The native date picker shows dd/mm or mm/dd depending on the phone's settings. The "Saving as Fri 11 Dec 2026" line under it is there to catch a mix-up.
12. The pasted message is saved as typed, including any sender name. Names of people other than the app's users can therefore end up in item text; acceptable for a class tool, worth a sentence in the privacy discussion.
13. The "Coming up" box on the class page is still the empty placeholder; the timeline step will fill it.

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
- **How does the date detection work, and why can it be wrong?** chrono-node is a rule-based parser (not AI): it matches patterns such as "Friday at 2pm" or "10/12/2026" against a reference date (today) and returns the date plus which parts were stated versus guessed. It can misread numbers or miss non-English words, so it only SUGGESTS: the person presses "Use this date" or types their own, sees it read back in words, and the server validates again.
- **Why run chrono in the browser and not on the server?** It handles no secrets, it is instant on a slow connection, and it knows the phone's own clock and zone. Trust is not affected, because the server never trusts the suggestion; it validates the final fields.
- **Why store dates in UTC but ask the browser for the time zone?** `timestamptz` stores one exact moment, which sorts and compares correctly and suits reminders later. Servers run on UTC, so only the browser knows the student's zone; the server turns "11 Dec, 14:00 Karachi" into 09:00Z (tested, including daylight saving).
- **dd/mm vs mm/dd?** The British parser is chosen because 10/12/2026 means 10 December here; the default US parser would suggest 12 October.
- **How do you stop someone adding an item to a class they are not in, or filing it under another class's course?** `createItem` calls `requireMember` first (404 otherwise), then checks the course belongs to that class; the database has a composite foreign key as a second barrier (and the browser test tries a forged course id).
- **Could someone store a malicious link?** Only http/https links pass `safeUrl`; `javascript:` and `data:` are rejected on save and again before rendering, and links open with `noopener noreferrer`.
- **Why no file uploads?** Storage limits on the free tier and the risk of hosting malware; links to Drive or a note cover the need.
- **What would you improve first?** Edit/delete, member confirmation of deadlines (next step), and a real usability test of the paste flow.

## 11. Changelog
- **v0.3.1:** fixed the course page failing to list items (ambiguous `items` -> `profiles` embed, now `profiles!created_by`); the page now logs the real database error.
- **v0.3 (step 3):** courses (add + list, any member); course page with items grouped by type; items: Deadline, Announcement, Study material (link or note); paste-and-confirm screen with chrono-node date detection (British dd/mm reading), WhatsApp prefix stripping, link/type/title suggestions, explicit confirm, read-back in words, past-date warning; time-zone-safe storage (browser zone -> UTC on the server); persistent 48px "Add item" button on every class tab; 26 new unit tests (43 total); new dependency `chrono-node`; no database changes.
- **v0.2 (steps 1-2):** scaffold, design system, full schema, signup/login/logout, create/join class spaces, invite code + share, class page with members, tab shell, health route, unit tests.
