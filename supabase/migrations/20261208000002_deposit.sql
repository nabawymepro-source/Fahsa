-- Deposit model: the customer pays Fahsa's commission online as a deposit (عربون) and the rest
-- at the lab. Fahsa keeps the deposit as its fee, so these bookings need no payout to the lab.
-- Older bookings (deposit_egp is null) were paid in full online and settle as before.

-- Deposit = the lab's commission on the total, rounded up to 5 EGP, at least 10 EGP, never above the total.
create or replace function public.deposit_for(p_total integer, p_pct numeric) returns integer
language sql immutable set search_path = public as $$
  select least(p_total, greatest(10, (ceil(p_total * p_pct / 100.0 / 5.0) * 5)::integer));
$$;

-- What the customer will pay online for these tests at this lab (shown before booking).
create or replace function public.booking_deposit(p_lab uuid, p_total integer) returns integer
language sql stable security definer set search_path = public as $$
  select deposit_for(p_total, commission_pct) from labs where id = p_lab and active;
$$;
grant execute on function public.booking_deposit(uuid, integer) to anon, authenticated;

alter table public.bookings
  add column deposit_egp integer check (deposit_egp is null or (deposit_egp > 0 and deposit_egp <= total_egp)),
  add column payment_claimed_at timestamptz;   -- the customer tapped «حوّلت»

-- New bookings get their deposit when they are created.
create or replace function public.set_booking_deposit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.deposit_egp is null then new.deposit_egp := deposit_for(new.total_egp, new.commission_pct); end if;
  return new;
end $$;
revoke all on function public.set_booking_deposit() from public, anon, authenticated;
drop trigger if exists bookings_deposit on public.bookings;
create trigger bookings_deposit before insert on public.bookings
  for each row execute function public.set_booking_deposit();

-- The customer says they have transferred, so the admin checks those first.
create or replace function public.claim_payment(p_booking uuid) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare v bookings;
begin
  update bookings set payment_claimed_at = coalesce(payment_claimed_at, now())
  where id = p_booking and customer_id = auth.uid() and status = 'pending_payment'
  returning * into v;
  if v.id is null then raise exception 'not_pending'; end if;
  return v;
end $$;
revoke all on function public.claim_payment(uuid) from public, anon;
grant execute on function public.claim_payment(uuid) to authenticated;

-- The payment row records what was actually paid online: the deposit.
create or replace function public.confirm_payment(p_booking uuid, p_method public.payment_method, p_ref text)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare v bookings;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  update bookings set status = 'paid', paid_at = now()
  where id = p_booking and status = 'pending_payment'
  returning * into v;
  if v.id is null then raise exception 'not_pending'; end if;
  insert into payments (booking_id, method, amount_egp, status, provider_ref)
  values (v.id, p_method, coalesce(v.deposit_egp, v.total_egp), 'succeeded', p_ref);
  return v;
end $$;

-- Reception also needs to know how much to collect.
drop function public.lab_find_voucher(text);
create function public.lab_find_voucher(p_code text)
returns table (booking_id uuid, code text, status public.booking_status, total_egp integer,
               member_name text, birth_date date, tests text[], paid_at timestamptz, deposit_egp integer)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  select b.id, b.code, b.status, b.total_egp, m.full_name, m.birth_date,
         array(select t.name_ar from booking_items i join tests t on t.id = i.test_id where i.booking_id = b.id order by t.name_ar),
         b.paid_at, b.deposit_egp
  from bookings b join family_members m on m.id = b.member_id
  where b.code = upper(trim(p_code)) and is_lab_staff(b.lab_id);
end $$;
revoke all on function public.lab_find_voucher(text) from public, anon;
grant execute on function public.lab_find_voucher(text) to authenticated;

-- Settlement: Fahsa collected the deposit (or the full total for older bookings) and earns the
-- deposit (or the commission). Payable to the lab = what Fahsa collected minus what it earns.
drop function public.admin_settlement(date, date);
create function public.admin_settlement(p_from date, p_to date)
returns table (lab_id uuid, lab_name text, bookings bigint, gross_egp bigint, commission_egp bigint, payable_egp bigint, paid_out_egp bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  return query
  with done as (
    select b.lab_id, b.total_egp,
           coalesce(b.deposit_egp, b.total_egp)::bigint as collected,
           coalesce(b.deposit_egp, round(b.total_egp * b.commission_pct / 100.0))::bigint as comm
    from bookings b
    where b.status in ('checked_in', 'completed')
      and (b.checked_in_at at time zone 'Africa/Cairo')::date between p_from and p_to
  )
  select l.id, l.name_ar, count(*)::bigint,
         sum(d.total_egp)::bigint, sum(d.comm)::bigint, sum(d.collected - d.comm)::bigint,
         coalesce((select sum(p.amount_egp) from lab_payouts p
                   where p.lab_id = l.id and p.period_from >= p_from and p.period_to <= p_to), 0)::bigint
  from done d join labs l on l.id = d.lab_id
  group by l.id, l.name_ar
  order by 4 desc;
end $$;
revoke all on function public.admin_settlement(date, date) from public, anon;
grant execute on function public.admin_settlement(date, date) to authenticated;

-- A refund returns what was paid online: the deposit (or the full total for older bookings).
create or replace function public.admin_mark_refunded(p_booking uuid, p_ref text) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare v bookings;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  update bookings set status = 'refunded'
  where id = p_booking and status = 'cancelled' and paid_at is not null
  returning * into v;
  if v.id is null then raise exception 'not_refundable'; end if;
  insert into payments (booking_id, method, amount_egp, status, provider_ref)
  select v.id, p.method, coalesce(v.deposit_egp, v.total_egp), 'refunded', p_ref
  from payments p where p.booking_id = v.id and p.status = 'succeeded' limit 1;
  return v;
end $$;

-- An unpaid booking is kept for 24 hours (expire_unpaid_bookings), so its hold says the same.
alter table public.bookings alter column hold_until set default (now() + interval '24 hours');
update public.bookings set hold_until = created_at + interval '24 hours' where status = 'pending_payment';
