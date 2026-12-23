-- =====================================================================
-- Sorted: STEP 4 migration (confirm and correct items)
-- Run this ONCE in Supabase > SQL Editor (after schema.sql). It is safe to run again.
-- It only ADDS things: no existing data is changed or deleted.
-- =====================================================================

-- 1. Two new columns on items.
--    revision        starts at 1 and goes up by 1 on every correction. It is how we notice that two people
--                    edited at the same moment (the second one is told to reload instead of overwriting).
--    last_edited_by  who wrote the CURRENT version (empty until someone corrects the item).
alter table public.items add column if not exists revision integer not null default 1 check (revision >= 1);
alter table public.items add column if not exists last_edited_by uuid references public.profiles(id) on delete set null;

-- 2. The edit history: one row per correction, with what changed (before and after), who, when, and why.
--    "changes" looks like {"title": {"from": "Quiz 3", "to": "Quiz 3 (moved)"}, "due": {"from": {...}, "to": {...}}}
create table if not exists public.item_edits (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items(id) on delete cascade,
  revision   integer not null check (revision >= 2),   -- the revision number this edit produced
  edited_by  uuid references public.profiles(id) on delete set null,
  changes    jsonb not null check (jsonb_typeof(changes) = 'object' and changes <> '{}'::jsonb),
  note       text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (item_id, revision)                            -- two edits can never claim the same revision
);
create index if not exists item_edits_item_idx on public.item_edits (item_id, revision desc);

-- 3. Security for the new table: same rule as every other table (RLS on, no policies, no public access).
alter table public.item_edits enable row level security;
revoke all on public.item_edits from anon, authenticated;
grant all on public.item_edits to service_role;

-- 4. CONFIRM: record that a member checked the current version of an item.
--    Rules enforced here, inside the database, in one step:
--      * the item must belong to the class,
--      * the member must have seen the current revision (otherwise "stale": it was corrected in the meantime),
--      * whoever wrote the current version cannot confirm their own work.
--    "for share" locks the item row, so a correction happening at the same moment has to wait its turn.
create or replace function public.confirm_item(p_item uuid, p_class uuid, p_user uuid, p_expected_revision integer)
returns jsonb
language plpgsql
as $$
declare
  cur public.items%rowtype;
begin
  select * into cur from public.items where id = p_item and class_id = p_class for share;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if cur.revision <> p_expected_revision then
    return jsonb_build_object('status', 'stale', 'revision', cur.revision);
  end if;
  if coalesce(cur.last_edited_by, cur.created_by) = p_user then
    return jsonb_build_object('status', 'own_item');
  end if;

  insert into public.item_confirmations (item_id, user_id, kind)
  values (p_item, p_user, 'confirm')
  on conflict (item_id, user_id) do nothing;   -- tapping twice is harmless
  return jsonb_build_object('status', 'ok');
end;
$$;

-- 5. CORRECT: change an item's details, record exactly what changed, and clear the old confirmations
--    (people confirmed the OLD details). All of this happens together or not at all.
create or replace function public.correct_item(
  p_item uuid, p_class uuid, p_user uuid, p_expected_revision integer,
  p_title text, p_body text, p_url text, p_due_at timestamptz, p_due_has_time boolean, p_note text
)
returns jsonb
language plpgsql
as $$
declare
  cur     public.items%rowtype;
  changes jsonb := '{}'::jsonb;
  new_rev integer;
begin
  select * into cur from public.items where id = p_item and class_id = p_class for update;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if cur.revision <> p_expected_revision then
    return jsonb_build_object('status', 'stale', 'revision', cur.revision);
  end if;

  -- Work out what actually changed (we never trust the caller to say).
  if cur.title is distinct from p_title then
    changes := changes || jsonb_build_object('title', jsonb_build_object('from', cur.title, 'to', p_title));
  end if;
  if cur.body is distinct from p_body then
    changes := changes || jsonb_build_object('body', jsonb_build_object('from', cur.body, 'to', p_body));
  end if;
  if cur.url is distinct from p_url then
    changes := changes || jsonb_build_object('url', jsonb_build_object('from', cur.url, 'to', p_url));
  end if;
  if cur.due_at is distinct from p_due_at or cur.due_has_time is distinct from p_due_has_time then
    changes := changes || jsonb_build_object('due', jsonb_build_object(
      'from', jsonb_build_object('at', cur.due_at, 'has_time', cur.due_has_time),
      'to',   jsonb_build_object('at', p_due_at,   'has_time', p_due_has_time)));
  end if;

  if changes = '{}'::jsonb then
    return jsonb_build_object('status', 'no_change');
  end if;

  new_rev := cur.revision + 1;
  update public.items
     set title = p_title, body = p_body, url = p_url, due_at = p_due_at, due_has_time = p_due_has_time,
         revision = new_rev, last_edited_by = p_user, updated_at = now()
   where id = p_item;
  insert into public.item_edits (item_id, revision, edited_by, changes, note)
  values (p_item, new_rev, p_user, changes, p_note);
  delete from public.item_confirmations where item_id = p_item;   -- the confirmations were for the old details

  return jsonb_build_object('status', 'ok', 'revision', new_rev);
end;
$$;

-- 6. Functions are callable by EVERYONE unless we say otherwise (row-level security does not cover them).
--    Only our server (service_role) may call these two, and our server calls them only after requireMember().
revoke all on function public.confirm_item(uuid, uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.confirm_item(uuid, uuid, uuid, integer) to service_role;
revoke all on function public.correct_item(uuid, uuid, uuid, integer, text, text, text, timestamptz, boolean, text) from public, anon, authenticated;
grant execute on function public.correct_item(uuid, uuid, uuid, integer, text, text, text, timestamptz, boolean, text) to service_role;

-- Check: item_edits should show rls_enabled = true, and both functions should list only service_role below.
select tablename, rowsecurity as rls_enabled from pg_tables where schemaname = 'public' and tablename = 'item_edits';
select p.proname as function_name,
       (select string_agg(r.rolname, ', ') from pg_roles r where has_function_privilege(r.oid, p.oid, 'execute')
         and r.rolname in ('anon', 'authenticated', 'service_role')) as can_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('confirm_item', 'correct_item');
