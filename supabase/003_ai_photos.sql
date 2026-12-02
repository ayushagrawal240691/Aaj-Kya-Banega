-- Aaj Kya Banega: reading leftovers from a photo, with AI, for chosen families only.
-- Run this once in Supabase, after 002: SQL Editor → New query → paste → Run.
-- Then turn it on for your family with the last statement at the bottom (it needs your email).
--
-- The AI costs money per photo, and the bill goes to whoever owns the API key. So:
-- - Only families listed in ai_households can use it. Nobody can add their own family to
--   the list from the app: only you, here in the SQL Editor.
-- - Each family gets a few photos a day (the limit is set in the server code).

-- Families that may use AI. No one can read or change this from the app.
create table public.ai_households (
  household_id uuid primary key references public.households (id) on delete cascade,
  added_at timestamptz not null default now()
);

-- How many photos each family has sent today.
create table public.ai_usage (
  household_id uuid not null references public.households (id) on delete cascade,
  day date not null,
  photos int not null default 0,
  primary key (household_id, day)
);

alter table public.ai_households enable row level security;
alter table public.ai_usage enable row level security;
-- No policies on purpose: the app can't touch these tables at all.
revoke all on public.ai_households, public.ai_usage from public, anon, authenticated;

-- Lets the app ask "is photo reading on for my family?" (to show or hide the button).
-- It only ever answers about the person asking.
create function public.ai_enabled_for_me() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.household_members m
    join public.ai_households a on a.household_id = m.household_id
    where m.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.ai_enabled_for_me from public, anon;
grant execute on function public.ai_enabled_for_me to authenticated;

-- Counts one photo for a family today. Returns false (and counts nothing) if the family
-- has already used up today's photos. Only the server code can call it.
create function public.use_ai_photo(h uuid, daily_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  used int;
begin
  insert into public.ai_usage as u (household_id, day, photos)
  values (h, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (household_id, day) do update set photos = u.photos + 1
    where u.photos < daily_limit
  returning photos into used;
  return used is not null;
end;
$$;

revoke execute on function public.use_ai_photo from public, anon, authenticated;
grant execute on function public.use_ai_photo to service_role;

-- ── Turn it on for your family ────────────────────────────────────────────────
-- Put the email you sign in with between the quotes, then run just this statement.
-- (Don't save your email in this file in GitHub: the repository is public.)
--
-- insert into public.ai_households (household_id)
-- select m.household_id
-- from public.household_members m
-- join auth.users u on u.id = m.user_id
-- where u.email = 'you@example.com' and m.role = 'owner'
-- on conflict do nothing;
