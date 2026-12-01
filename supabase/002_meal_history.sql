-- Aaj Kya Banega: meal history (what was cooked, for variety and the "This week" view).
-- Run this once in Supabase, after schema.sql: SQL Editor → New query → paste → Run.

-- One row per meal per day: which dish the family chose to cook.
create table public.meal_log (
  household_id uuid not null references public.households (id) on delete cascade,
  date date not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner')),
  dish_id text not null,
  chosen_by uuid default auth.uid() references auth.users (id) on delete set null,
  chosen_at timestamptz not null default now(),
  primary key (household_id, date, meal)
);

alter table public.meal_log enable row level security;

revoke all on public.meal_log from anon;
grant select, insert, update, delete on public.meal_log to authenticated;

-- Same rule as leftovers: only members of the family can see or change its meals.
create policy "Members can see their family's meals"
  on public.meal_log for select to authenticated
  using (public.is_household_member(household_id));

create policy "Members can choose meals"
  on public.meal_log for insert to authenticated
  with check (public.is_household_member(household_id));

create policy "Members can change meals"
  on public.meal_log for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members can un-choose meals"
  on public.meal_log for delete to authenticated
  using (public.is_household_member(household_id));
