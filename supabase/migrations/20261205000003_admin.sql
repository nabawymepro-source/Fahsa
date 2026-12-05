-- Admin dashboard support: link staff accounts to labs, record refunds, and settlement reports.

-- Link an existing auth user (by email) to a lab as staff. The account itself is created in
-- Supabase Auth (dashboard or invite); this only grants the role and the lab.
create or replace function public.admin_link_staff(p_email text, p_lab uuid) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'user_not_found'; end if;
  if not exists (select 1 from labs where id = p_lab) then raise exception 'lab_not_found'; end if;
  update profiles set role = 'lab_staff' where id = v_user and role = 'customer';
  insert into lab_staff (lab_id, user_id) values (p_lab, v_user) on conflict do nothing;
  return v_user;
end $$;

create or replace function public.admin_unlink_staff(p_user uuid, p_lab uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  delete from lab_staff where user_id = p_user and lab_id = p_lab;
  if not exists (select 1 from lab_staff where user_id = p_user) then
    update profiles set role = 'customer' where id = p_user and role = 'lab_staff';
  end if;
end $$;

-- Staff list with emails (auth.users is not readable from the client).
create or replace function public.admin_list_staff()
returns table (user_id uuid, email text, lab_id uuid, lab_name text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  return query
  select s.user_id, u.email::text, s.lab_id, l.name_ar
  from lab_staff s join auth.users u on u.id = s.user_id join labs l on l.id = s.lab_id
  order by l.name_ar, u.email;
end $$;

-- A cancelled booking that had been paid: admin records that the money went back.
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
  select v.id, p.method, v.total_egp, 'refunded', p_ref
  from payments p where p.booking_id = v.id and p.status = 'succeeded' limit 1;
  return v;
end $$;

-- What each lab is owed for bookings that were actually done (checked in or completed) in a period.
create or replace function public.admin_settlement(p_from date, p_to date)
returns table (lab_id uuid, lab_name text, bookings bigint, gross_egp bigint, commission_egp bigint, payable_egp bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  return query
  select l.id, l.name_ar, count(b.id),
         coalesce(sum(b.total_egp), 0)::bigint,
         coalesce(sum(round(b.total_egp * b.commission_pct / 100.0)), 0)::bigint,
         coalesce(sum(b.total_egp - round(b.total_egp * b.commission_pct / 100.0)), 0)::bigint
  from labs l
  join bookings b on b.lab_id = l.id
   and b.status in ('checked_in', 'completed')
   and b.checked_in_at >= p_from and b.checked_in_at < (p_to + 1)
  group by l.id, l.name_ar
  order by 4 desc;
end $$;

revoke all on function public.admin_link_staff(text, uuid)   from public, anon;
revoke all on function public.admin_unlink_staff(uuid, uuid) from public, anon;
revoke all on function public.admin_list_staff()             from public, anon;
revoke all on function public.admin_mark_refunded(uuid, text) from public, anon;
revoke all on function public.admin_settlement(date, date)   from public, anon;
grant execute on function public.admin_link_staff(text, uuid)    to authenticated;
grant execute on function public.admin_unlink_staff(uuid, uuid)  to authenticated;
grant execute on function public.admin_list_staff()              to authenticated;
grant execute on function public.admin_mark_refunded(uuid, text) to authenticated;
grant execute on function public.admin_settlement(date, date)    to authenticated;

-- Admin needs the patient name next to each payment/refund (read only).
create policy family_admin_read on public.family_members for select using (public.is_admin());
