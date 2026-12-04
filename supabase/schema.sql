-- =====================================================================
-- Sorted: database schema (v0.2)
-- Run this ONCE in Supabase > SQL Editor. It is safe to run again.
-- Steps 1-2 of the app use: profiles, class_spaces, class_members.
-- The other tables are created now so the SQL only needs running once;
-- later steps (courses, items, timeline, reminders) will use them.
-- =====================================================================

-- One row per person. "id" is the same id Supabase Auth gives the account.
-- Email and password live in Supabase Auth (auth.users), never in our tables.
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  created_at   timestamptz not null default now()
);

-- A class space is the shared "room" a class joins using the invite code.
-- The CHECK makes the database itself reject malformed codes (8 chars, no I, L, O, 0, 1).
create table if not exists public.class_spaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 60),
  invite_code text not null unique check (invite_code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Who belongs to which class (many-to-many). The pair (class_id, user_id) is the
-- primary key, so nobody can be a member of the same class twice.
create table if not exists public.class_members (
  class_id  uuid not null references public.class_spaces(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  role      text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_members_user_idx on public.class_members (user_id);

-- ---- Used from step 3 onward ----------------------------------------

create table if not exists public.courses (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.class_spaces(id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 80),
  code       text check (char_length(code) <= 20),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (class_id, name),
  unique (id, class_id)  -- lets items point at (course, class) together, see below
);

-- Deadline / Announcement / Study Material. The composite foreign key guarantees an item's
-- course really belongs to the item's class, so items can't be filed into another class's course.
create table if not exists public.items (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.class_spaces(id) on delete cascade,
  course_id    uuid not null,
  type         text not null check (type in ('deadline', 'announcement', 'material')),
  title        text not null check (char_length(title) between 1 and 150),
  body         text check (char_length(body) <= 5000),
  url          text check (char_length(url) <= 2000),
  due_at       timestamptz,
  due_has_time boolean not null default true,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  foreign key (course_id, class_id) references public.courses (id, class_id) on delete cascade,
  check (type <> 'deadline' or due_at is not null)  -- a deadline must have a date
);
create index if not exists items_class_due_idx on public.items (class_id, due_at);
create index if not exists items_course_idx    on public.items (course_id);

-- "Confirm or correct" from other members, so the CR is not a single point of failure.
create table if not exists public.item_confirmations (
  item_id    uuid not null references public.items(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('confirm', 'correct')),
  note       text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

-- Private layer (job shifts etc.). Only ever read back for the owner.
create table if not exists public.personal_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 100),
  starts_at  timestamptz not null,
  ends_at    timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index if not exists personal_events_user_idx on public.personal_events (user_id, starts_at);

-- Remembers which reminder went to whom. The primary key makes "never send twice" a database guarantee.
create table if not exists public.reminders_sent (
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind    text not null check (kind in ('3d', '1d')),
  sent_at timestamptz not null default now(),
  primary key (item_id, user_id, kind)
);

-- =====================================================================
-- SECURITY: row-level security ON, and deliberately NO policies.
-- With RLS on and no policy, the public (anon) and signed-in (authenticated)
-- roles can read or write nothing. Only our server, using the secret key
-- (service_role), can touch data, and only after our code checks membership.
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.class_spaces      enable row level security;
alter table public.class_members     enable row level security;
alter table public.courses           enable row level security;
alter table public.items             enable row level security;
alter table public.item_confirmations enable row level security;
alter table public.personal_events   enable row level security;
alter table public.reminders_sent    enable row level security;

-- Belt and braces: also remove the table permissions themselves from the public roles,
-- including for tables created later.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Check: every row below should show rls_enabled = true.
select tablename, rowsecurity as rls_enabled
from pg_tables where schemaname = 'public' order by tablename;
