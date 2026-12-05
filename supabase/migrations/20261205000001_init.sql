-- فحصة (Fahsa) — initial schema
-- One Supabase project serves three apps: the family mobile app, the lab dashboard, and the admin dashboard.
-- Access is decided by profiles.role + RLS. Prices are always computed on the server (never trusted from the client).

create extension if not exists pgcrypto;

-- ───────────────────────── enums ─────────────────────────
create type public.user_role      as enum ('customer', 'lab_staff', 'admin');
create type public.provider_kind  as enum ('lab', 'radiology', 'both');
create type public.test_kind      as enum ('lab', 'radiology');
create type public.relation_kind  as enum ('self', 'spouse', 'child', 'parent', 'other');
create type public.sex_kind       as enum ('male', 'female');
create type public.booking_status as enum ('pending_payment', 'paid', 'checked_in', 'completed', 'cancelled', 'refunded');
create type public.payment_method as enum ('instapay', 'wallet', 'card');
create type public.payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');

-- ───────────────────────── tables ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.user_role not null default 'customer',
  full_name   text,
  phone       text,
  created_at  timestamptz not null default now()
);

create table public.areas (
  id       text primary key,            -- 'nasr_city', 'faisal'
  name_ar  text not null,
  active   boolean not null default false
);

create table public.labs (
  id             uuid primary key default gen_random_uuid(),
  name_ar        text not null,
  kind           public.provider_kind not null default 'lab',
  area_id        text not null references public.areas (id),
  address_ar     text,
  phone          text,
  lat            double precision,
  lng            double precision,
  hours_ar       text,
  home_visit     boolean not null default false,
  commission_pct numeric(5,2) not null default 10 check (commission_pct between 0 and 50),
  active         boolean not null default false,
  created_at     timestamptz not null default now()
);

create table public.lab_staff (
  lab_id   uuid not null references public.labs (id) on delete cascade,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  primary key (lab_id, user_id)
);

create table public.tests (
  id       uuid primary key default gen_random_uuid(),
  code     text unique not null,         -- 'CBC', 'VITD'
  name_ar  text not null,
  name_en  text,
  kind     public.test_kind not null default 'lab',
  prep_ar  text,                         -- 'صيام ٨ ساعات'
  popular  boolean not null default false
);

create table public.lab_prices (
  lab_id        uuid not null references public.labs (id) on delete cascade,
  test_id       uuid not null references public.tests (id) on delete cascade,
  price_egp     integer not null check (price_egp > 0),
  result_hours  integer not null check (result_hours > 0),
  active        boolean not null default true,
  updated_at    timestamptz not null default now(),
  primary key (lab_id, test_id)
);

create table public.family_members (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  full_name   text not null,
  relation    public.relation_kind not null,
  birth_date  date,
  sex         public.sex_kind,
  consent_at  timestamptz not null default now(),  -- explicit consent to store this member's results
  created_at  timestamptz not null default now()
);

create sequence public.booking_code_seq start 1001;

create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  code            text unique not null default ('FH-' || nextval('public.booking_code_seq')),
  customer_id     uuid not null references public.profiles (id),
  member_id       uuid not null references public.family_members (id),
  lab_id          uuid not null references public.labs (id),
  status          public.booking_status not null default 'pending_payment',
  total_egp       integer not null check (total_egp > 0),
  commission_pct  numeric(5,2) not null,
  hold_until      timestamptz not null default (now() + interval '15 minutes'),
  created_at      timestamptz not null default now(),
  paid_at         timestamptz,
  checked_in_at   timestamptz,
  completed_at    timestamptz,
  cancelled_at    timestamptz
);

create table public.booking_items (
  booking_id    uuid not null references public.bookings (id) on delete cascade,
  test_id       uuid not null references public.tests (id),
  price_egp     integer not null,
  result_hours  integer not null,
  primary key (booking_id, test_id)
);

create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references public.bookings (id) on delete cascade,
  method        public.payment_method not null,
  amount_egp    integer not null,
  status        public.payment_status not null default 'pending',
  provider_ref  text,
  created_at    timestamptz not null default now()
);

create table public.results (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid not null references public.bookings (id) on delete cascade,
  member_id    uuid not null references public.family_members (id) on delete cascade,
  file_path    text not null,             -- path inside the private 'results' storage bucket
  uploaded_by  uuid references public.profiles (id),
  created_at   timestamptz not null default now()
);

create index on public.lab_prices (test_id) where active;
create index on public.bookings (customer_id, created_at desc);
create index on public.bookings (lab_id, status);
create index on public.family_members (owner_id);
create index on public.results (member_id, created_at desc);

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_lab_staff(p_lab uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from lab_staff where lab_id = p_lab and user_id = auth.uid());
$$;

-- New auth user → profile + a "self" family member.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, phone, full_name)
  values (new.id, new.phone, coalesce(new.raw_user_meta_data ->> 'full_name', null));
  insert into family_members (owner_id, full_name, relation)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', 'أنا'), 'self');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles       enable row level security;
alter table public.areas          enable row level security;
alter table public.labs           enable row level security;
alter table public.lab_staff      enable row level security;
alter table public.tests          enable row level security;
alter table public.lab_prices     enable row level security;
alter table public.family_members enable row level security;
alter table public.bookings       enable row level security;
alter table public.booking_items  enable row level security;
alter table public.payments       enable row level security;
alter table public.results        enable row level security;

-- profiles: you see and edit yourself; you can't change your own role.
create policy profiles_self_read  on public.profiles for select using (id = auth.uid() or public.is_admin());
create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;
create policy profiles_self_write on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());
create policy profiles_admin_all  on public.profiles for all using (public.is_admin()) with check (public.is_admin());

-- catalogue: public read of active rows; admin writes; lab staff manage their own prices.
create policy areas_read  on public.areas  for select using (true);
create policy areas_admin on public.areas  for all using (public.is_admin()) with check (public.is_admin());
create policy labs_read   on public.labs   for select using (active or public.is_admin() or public.is_lab_staff(id));
create policy labs_admin  on public.labs   for all using (public.is_admin()) with check (public.is_admin());
create policy tests_read  on public.tests  for select using (true);
create policy tests_admin on public.tests  for all using (public.is_admin()) with check (public.is_admin());
create policy prices_read on public.lab_prices for select
  using ((active and exists (select 1 from public.labs l where l.id = lab_id and l.active)) or public.is_admin() or public.is_lab_staff(lab_id));
create policy prices_staff on public.lab_prices for all
  using (public.is_admin() or public.is_lab_staff(lab_id)) with check (public.is_admin() or public.is_lab_staff(lab_id));
create policy lab_staff_read on public.lab_staff for select using (user_id = auth.uid() or public.is_admin());
create policy lab_staff_admin on public.lab_staff for all using (public.is_admin()) with check (public.is_admin());

-- family: owner only.
create policy family_owner on public.family_members for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- bookings: customer reads own; lab staff read paid+ bookings of their lab; admin all. Writes go through RPCs only.
create policy bookings_customer on public.bookings for select using (customer_id = auth.uid());
create policy bookings_lab on public.bookings for select
  using (public.is_lab_staff(lab_id) and status in ('paid', 'checked_in', 'completed'));
create policy bookings_admin on public.bookings for all using (public.is_admin()) with check (public.is_admin());

create policy items_read on public.booking_items for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));   -- inherits bookings RLS
create policy payments_read on public.payments for select
  using (exists (select 1 from public.bookings b where b.id = booking_id and (b.customer_id = auth.uid() or public.is_admin())));
create policy payments_admin on public.payments for all using (public.is_admin()) with check (public.is_admin());

-- results: family owner reads; lab staff insert for their own lab's bookings; admin all.
create policy results_owner on public.results for select
  using (exists (select 1 from public.family_members m where m.id = member_id and m.owner_id = auth.uid()));
create policy results_lab_insert on public.results for insert
  with check (exists (select 1 from public.bookings b
                      where b.id = booking_id and b.member_id = results.member_id
                        and public.is_lab_staff(b.lab_id) and b.status in ('checked_in', 'completed')));
create policy results_lab_read on public.results for select
  using (exists (select 1 from public.bookings b where b.id = booking_id and public.is_lab_staff(b.lab_id)));
create policy results_admin on public.results for all using (public.is_admin()) with check (public.is_admin());

-- ───────────────────────── RPCs ─────────────────────────
-- Compare: labs in an area that offer ALL the requested tests, with the final total and the slowest result time.
create or replace function public.compare_labs(p_test_ids uuid[], p_area text)
returns table (lab_id uuid, name_ar text, address_ar text, hours_ar text, lat double precision, lng double precision,
               home_visit boolean, total_egp integer, result_hours integer)
language sql stable security invoker set search_path = public as $$
  select l.id, l.name_ar, l.address_ar, l.hours_ar, l.lat, l.lng, l.home_visit,
         sum(p.price_egp)::int, max(p.result_hours)::int
  from labs l
  join lab_prices p on p.lab_id = l.id and p.active and p.test_id = any (p_test_ids)
  where l.active and l.area_id = p_area
  group by l.id
  having count(distinct p.test_id) = cardinality(p_test_ids)
  order by 8 asc;
$$;

-- Create a booking. Prices come from lab_prices, never from the client.
create or replace function public.create_booking(p_lab uuid, p_member uuid, p_test_ids uuid[])
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking bookings;
  v_total   integer;
  v_count   integer;
  v_comm    numeric;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if cardinality(p_test_ids) is null or cardinality(p_test_ids) = 0 then raise exception 'no_tests'; end if;
  if not exists (select 1 from family_members where id = p_member and owner_id = auth.uid()) then
    raise exception 'member_not_yours';
  end if;
  select commission_pct into v_comm from labs where id = p_lab and active;
  if v_comm is null then raise exception 'lab_unavailable'; end if;

  select count(*), sum(price_egp) into v_count, v_total
  from lab_prices where lab_id = p_lab and active and test_id = any (p_test_ids);
  if v_count <> cardinality(p_test_ids) then raise exception 'test_not_offered'; end if;

  insert into bookings (customer_id, member_id, lab_id, total_egp, commission_pct)
  values (auth.uid(), p_member, p_lab, v_total, v_comm)
  returning * into v_booking;

  insert into booking_items (booking_id, test_id, price_egp, result_hours)
  select v_booking.id, test_id, price_egp, result_hours
  from lab_prices where lab_id = p_lab and active and test_id = any (p_test_ids);

  return v_booking;
end $$;

-- Customer cancels before check-in. Refund is handled by admin/payment provider.
create or replace function public.cancel_booking(p_booking uuid) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare v bookings;
begin
  update bookings set status = 'cancelled', cancelled_at = now()
  where id = p_booking and customer_id = auth.uid() and status in ('pending_payment', 'paid')
  returning * into v;
  if v.id is null then raise exception 'cannot_cancel'; end if;
  return v;
end $$;

-- Admin confirms a manual payment (InstaPay/wallet) until a gateway is wired.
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
  values (v.id, p_method, v.total_egp, 'succeeded', p_ref);
  return v;
end $$;

-- Lab staff scans the voucher QR (the booking code) at reception.
create or replace function public.check_in_voucher(p_code text) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare v bookings;
begin
  select * into v from bookings where code = upper(trim(p_code));
  if v.id is null then raise exception 'voucher_not_found'; end if;
  if not is_lab_staff(v.lab_id) then raise exception 'wrong_lab'; end if;
  if v.status <> 'paid' then raise exception 'voucher_not_valid'; end if;
  update bookings set status = 'checked_in', checked_in_at = now() where id = v.id returning * into v;
  return v;
end $$;

revoke all on function public.create_booking(uuid, uuid, uuid[])                   from public, anon;
revoke all on function public.cancel_booking(uuid)                                 from public, anon;
revoke all on function public.confirm_payment(uuid, public.payment_method, text)   from public, anon;
revoke all on function public.check_in_voucher(text)                               from public, anon;
grant execute on function public.create_booking(uuid, uuid, uuid[])                to authenticated;
grant execute on function public.cancel_booking(uuid)                              to authenticated;
grant execute on function public.confirm_payment(uuid, public.payment_method, text) to authenticated;
grant execute on function public.check_in_voucher(text)                            to authenticated;
grant execute on function public.compare_labs(uuid[], text)                        to anon, authenticated;
