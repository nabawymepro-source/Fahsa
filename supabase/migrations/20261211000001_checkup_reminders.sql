-- Periodic check-ups for chronic patients and the elderly («متابعة العيلة»): a family member can have
-- tests that repeat every N months. The app shows what is due, the phone reminds a week before, and
-- doing the test through Labby moves the next date on by itself.

create table public.checkup_reminders (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  member_id     uuid not null references public.family_members (id) on delete cascade,
  test_id       uuid not null references public.tests (id),
  every_months  smallint not null check (every_months in (1, 2, 3, 4, 6, 12)),
  last_done_on  date not null,
  next_due_on   date generated always as ((last_done_on + make_interval(months => every_months::int))::date) stored,
  notified_for  date,                                  -- the due date we already sent an in-app reminder for
  created_at    timestamptz not null default now(),
  unique (member_id, test_id)
);
create index checkup_reminders_owner_idx on public.checkup_reminders (owner_id, next_due_on);
create index checkup_reminders_due_idx on public.checkup_reminders (next_due_on);

alter table public.checkup_reminders enable row level security;
create policy checkup_reminders_owner on public.checkup_reminders for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid()
              and exists (select 1 from public.family_members m where m.id = member_id and m.owner_id = auth.uid()));

-- The customer can only set the schedule; the reminder bookkeeping is ours.
create function public.checkup_reminders_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.last_done_on > (now() at time zone 'Africa/Cairo')::date then raise exception 'future_date'; end if;
  if tg_op = 'INSERT' then new.notified_for := null;
  elsif new.last_done_on is distinct from old.last_done_on or new.every_months is distinct from old.every_months then
    new.notified_for := null;                          -- a new due date gets a new reminder
  end if;
  return new;
end $$;
create trigger checkup_reminders_guard before insert or update on public.checkup_reminders
  for each row execute function public.checkup_reminders_guard();

-- Doing the test through Labby counts: on check-in, the matching follow-ups restart from today.
create function public.bump_checkups() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'checked_in' and old.status is distinct from 'checked_in' then
    update checkup_reminders r
       set last_done_on = (coalesce(new.checked_in_at, now()) at time zone 'Africa/Cairo')::date
     where r.member_id = new.member_id
       and r.test_id in (select i.test_id from booking_items i where i.booking_id = new.id);
  end if;
  return new;
end $$;
revoke all on function public.bump_checkups() from public, anon, authenticated;
create trigger bookings_bump_checkups after update of status on public.bookings
  for each row execute function public.bump_checkups();

-- A week before (or as soon as it is overdue), one in-app notification per due date.
create function public.notify_due_checkups() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with due as (
    update checkup_reminders r
       set notified_for = r.next_due_on
     where r.next_due_on <= (now() at time zone 'Africa/Cairo')::date + 7
       and r.notified_for is distinct from r.next_due_on
    returning r.owner_id, r.member_id, r.test_id, r.next_due_on
  )
  insert into notifications (user_id, kind, title_ar, body_ar)
  select d.owner_id, 'checkup_due',
         'معاد ' || t.name_ar || case when m.relation = 'self' then '' else ' لـ' || m.full_name end || ' قرّب',
         'احجزه من لابي بالسعر النهائي، وإحنا نفكّرك بالمعاد الجاي.'
  from due d join tests t on t.id = d.test_id join family_members m on m.id = d.member_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.notify_due_checkups() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('labby-checkups', '15 7 * * *', 'select public.notify_due_checkups()');
  end if;
end $$;
