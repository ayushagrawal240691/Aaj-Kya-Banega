-- Aaj Kya Banega: database tables and security rules.
-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
--
-- How privacy works: Row Level Security (RLS) is switched on for every table, so the
-- database itself checks who is asking. You can only see a family (and its leftovers)
-- if you are a member of it. You become a member by creating the family, or by
-- entering its family code.

-- ── Tables ─────────────────────────────────────────────────────────────────────

-- One row per family. `family` has the same shape as data/sample-family.json.
create table public.households (
  id uuid primary key default gen_random_uuid(),
  family jsonb not null,
  join_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Who belongs to which family. The person who creates it is the owner.
create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- Leftovers, shared by everyone in the family.
create table public.leftovers (
  household_id uuid not null references public.households (id) on delete cascade,
  item text not null,
  quantity text not null default '',
  use_by date not null,
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (household_id, item)
);

-- ── Helpers ────────────────────────────────────────────────────────────────────
-- "security definer" lets these look at household_members without the rules below
-- calling themselves in a loop. They only ever answer about the person asking.

create function public.is_household_member(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = h and m.user_id = (select auth.uid())
  );
$$;

create function public.is_household_owner(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = h and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- Create a family and make the person asking its owner.
create function public.create_household(p_family jsonb) returns public.households
language plpgsql security definer set search_path = '' as $$
declare
  h public.households;
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in first';
  end if;
  insert into public.households (family, created_by)
  values (p_family, (select auth.uid()))
  returning * into h;
  insert into public.household_members (household_id, user_id, role)
  values (h.id, (select auth.uid()), 'owner');
  return h;
end;
$$;

-- Join a family with its code. Returns the family's id.
create function public.join_household(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  h uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in first';
  end if;
  select id into h from public.households where join_code = upper(trim(p_code));
  if h is null then
    raise exception 'No family found with that code';
  end if;
  insert into public.household_members (household_id, user_id)
  values (h, (select auth.uid()))
  on conflict do nothing;
  return h;
end;
$$;

-- Only signed-in people may call these.
revoke execute on function public.is_household_member, public.is_household_owner,
  public.create_household, public.join_household from public, anon;
grant execute on function public.is_household_member, public.is_household_owner,
  public.create_household, public.join_household to authenticated;

-- ── Security rules (Row Level Security) ────────────────────────────────────────

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.leftovers enable row level security;

revoke all on public.households, public.household_members, public.leftovers from anon;
grant select, update on public.households to authenticated;
grant select, delete on public.household_members to authenticated;
grant select, insert, update, delete on public.leftovers to authenticated;

create policy "Members can see their family"
  on public.households for select to authenticated
  using (public.is_household_member(id));

create policy "Owners can update their family"
  on public.households for update to authenticated
  using (public.is_household_owner(id))
  with check (public.is_household_owner(id));

create policy "Members can see who is in their family"
  on public.household_members for select to authenticated
  using (public.is_household_member(household_id));

create policy "You can leave a family"
  on public.household_members for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Members can see their family's leftovers"
  on public.leftovers for select to authenticated
  using (public.is_household_member(household_id));

create policy "Members can add leftovers"
  on public.leftovers for insert to authenticated
  with check (public.is_household_member(household_id));

create policy "Members can change leftovers"
  on public.leftovers for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members can remove leftovers"
  on public.leftovers for delete to authenticated
  using (public.is_household_member(household_id));
