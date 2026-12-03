-- Aaj Kya Banega: a simpler check for photo reading (after 003).
-- Run this once in Supabase: SQL Editor → New query → paste → Run.
--
-- Why: the photo reader used to look in the tables itself, using Supabase's admin key. In this
-- project that key isn't allowed to read new tables, so it wrongly said "isn't turned on for your
-- family". Now it asks, as the signed-in person, this one question instead.

-- Is photo reading on for my family, and is there a photo left today? If so, count this one.
-- Answers 'ok', 'not_enabled' or 'limit'. It only ever looks at the family of the person asking.
create function public.claim_ai_photo(daily_limit int) returns text
language plpgsql security definer set search_path = '' as $$
declare
  h uuid;
  used int;
begin
  select a.household_id into h
  from public.household_members m
  join public.ai_households a on a.household_id = m.household_id
  where m.user_id = (select auth.uid())
  limit 1;

  if h is null then
    return 'not_enabled';
  end if;

  insert into public.ai_usage as u (household_id, day, photos)
  values (h, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (household_id, day) do update set photos = u.photos + 1
    where u.photos < least(greatest(daily_limit, 1), 200)
  returning photos into used;

  return case when used is null then 'limit' else 'ok' end;
end;
$$;

revoke execute on function public.claim_ai_photo from public, anon;
grant execute on function public.claim_ai_photo to authenticated;
