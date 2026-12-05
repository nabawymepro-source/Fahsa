-- In-app notifications, lab payouts, Cairo-time settlements, and expiry of unpaid bookings.

-- ───────── notifications ─────────
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null,                 -- 'result_ready' | 'payment_confirmed' | 'booking_expired'
  title_ar    text not null,
  body_ar     text,
  booking_id  uuid references public.bookings (id) on delete cascade,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy notifications_owner_read on public.notifications for select using (user_id = auth.uid());
create policy notifications_owner_mark on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.notify_on_booking_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_member text;
begin
  select full_name into v_member from family_members where id = new.member_id;
  if new.status = 'paid' and old.status = 'pending_payment' then
    insert into notifications (user_id, kind, title_ar, body_ar, booking_id)
    values (new.customer_id, 'payment_confirmed', 'الدفع اتأكد، وقسيمتك جاهزة',
            'قدّم القسيمة ' || new.code || ' في الاستقبال.', new.id);
  elsif new.status = 'completed' and old.status = 'checked_in' then
    insert into notifications (user_id, kind, title_ar, body_ar, booking_id)
    values (new.customer_id, 'result_ready', 'نتيجة ' || v_member || ' جاهزة',
            'افتح ملف العيلة عشان تشوفها أو تبعتها للدكتور.', new.id);
  elsif new.status = 'cancelled' and old.status = 'pending_payment' and new.cancelled_at is not null
        and coalesce(current_setting('fahsa.expiring', true), '') = 'on' then
    insert into notifications (user_id, kind, title_ar, body_ar, booking_id)
    values (new.customer_id, 'booking_expired', 'الحجز ' || new.code || ' اتلغى',
            'مفيش تحويل وصل خلال ٢٤ ساعة. تقدر تحجز تاني في أي وقت.', new.id);
  end if;
  return new;
end $$;

create trigger bookings_notify after update of status on public.bookings
  for each row when (old.status is distinct from new.status)
  execute function public.notify_on_booking_change();

-- ───────── expiry of unpaid bookings ─────────
-- The price is held for 15 minutes in the UI, but a late transfer can still be matched for 24 hours.
create or replace function public.expire_unpaid_bookings() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform set_config('fahsa.expiring', 'on', true);
  update bookings set status = 'cancelled', cancelled_at = now()
  where status = 'pending_payment' and created_at < now() - interval '24 hours';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.expire_unpaid_bookings() from public, anon, authenticated;

-- Run it hourly where pg_cron is available (enable it in Supabase › Database › Extensions).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('fahsa-expire-unpaid', '7 * * * *', 'select public.expire_unpaid_bookings()');
  end if;
end $$;

-- ───────── settlements in Cairo time + recorded payouts ─────────
create table public.lab_payouts (
  id           uuid primary key default gen_random_uuid(),
  lab_id       uuid not null references public.labs (id),
  period_from  date not null,
  period_to    date not null check (period_to >= period_from),
  amount_egp   integer not null check (amount_egp >= 0),
  reference    text not null,
  created_by   uuid references public.profiles (id),
  created_at   timestamptz not null default now()
);
alter table public.lab_payouts enable row level security;
create policy payouts_admin on public.lab_payouts for all using (public.is_admin()) with check (public.is_admin());
create policy payouts_lab_read on public.lab_payouts for select using (public.is_lab_staff(lab_id));

drop function public.admin_settlement(date, date);
create function public.admin_settlement(p_from date, p_to date)
returns table (lab_id uuid, lab_name text, bookings bigint, gross_egp bigint, commission_egp bigint, payable_egp bigint, paid_out_egp bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  return query
  with done as (
    select b.lab_id, b.total_egp, round(b.total_egp * b.commission_pct / 100.0)::bigint as comm
    from bookings b
    where b.status in ('checked_in', 'completed')
      and (b.checked_in_at at time zone 'Africa/Cairo')::date between p_from and p_to
  )
  select l.id, l.name_ar, count(*)::bigint,
         sum(d.total_egp)::bigint, sum(d.comm)::bigint, sum(d.total_egp - d.comm)::bigint,
         coalesce((select sum(p.amount_egp) from lab_payouts p
                   where p.lab_id = l.id and p.period_from >= p_from and p.period_to <= p_to), 0)::bigint
  from done d join labs l on l.id = d.lab_id
  group by l.id, l.name_ar
  order by 4 desc;
end $$;
revoke all on function public.admin_settlement(date, date) from public, anon;
grant execute on function public.admin_settlement(date, date) to authenticated;

create or replace function public.admin_record_payout(p_lab uuid, p_from date, p_to date, p_amount integer, p_ref text)
returns public.lab_payouts
language plpgsql security definer set search_path = public as $$
declare v lab_payouts;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  if coalesce(trim(p_ref), '') = '' then raise exception 'reference_required'; end if;
  insert into lab_payouts (lab_id, period_from, period_to, amount_egp, reference, created_by)
  values (p_lab, p_from, p_to, p_amount, trim(p_ref), auth.uid()) returning * into v;
  return v;
end $$;
revoke all on function public.admin_record_payout(uuid, date, date, integer, text) from public, anon;
grant execute on function public.admin_record_payout(uuid, date, date, integer, text) to authenticated;
