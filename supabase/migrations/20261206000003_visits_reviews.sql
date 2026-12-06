-- 1) Visit time + home visit on bookings.  2) Lab reviews after a completed visit.

-- ───────────── visit time & home visit ─────────────
alter table public.bookings
  add column visit_at     timestamptz,
  add column home_visit   boolean not null default false,
  add column home_address text check (char_length(home_address) <= 300);

drop function public.create_booking(uuid, uuid, uuid[]);

-- Same as before (prices always come from lab_prices), plus an optional visit time and home visit.
create function public.create_booking(
  p_lab uuid, p_member uuid, p_test_ids uuid[],
  p_visit_at timestamptz default null, p_home_visit boolean default false, p_home_address text default null)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking bookings;
  v_total   integer;
  v_count   integer;
  v_comm    numeric;
  v_home    boolean;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if cardinality(p_test_ids) is null or cardinality(p_test_ids) = 0 then raise exception 'no_tests'; end if;
  if not exists (select 1 from family_members where id = p_member and owner_id = auth.uid()) then
    raise exception 'member_not_yours';
  end if;
  select commission_pct, home_visit into v_comm, v_home from labs where id = p_lab and active;
  if v_comm is null then raise exception 'lab_unavailable'; end if;
  if p_visit_at is not null and (p_visit_at < now() - interval '5 minutes' or p_visit_at > now() + interval '30 days') then
    raise exception 'bad_visit_time';
  end if;
  if coalesce(p_home_visit, false) then
    if not v_home then raise exception 'no_home_visit'; end if;
    if coalesce(btrim(p_home_address), '') = '' then raise exception 'address_required'; end if;
  end if;

  select count(*), sum(price_egp) into v_count, v_total
  from lab_prices where lab_id = p_lab and active and test_id = any (p_test_ids);
  if v_count <> cardinality(p_test_ids) then raise exception 'test_not_offered'; end if;

  insert into bookings (customer_id, member_id, lab_id, total_egp, commission_pct, visit_at, home_visit, home_address)
  values (auth.uid(), p_member, p_lab, v_total, v_comm, p_visit_at, coalesce(p_home_visit, false),
          case when p_home_visit then btrim(p_home_address) end)
  returning * into v_booking;

  insert into booking_items (booking_id, test_id, price_egp, result_hours)
  select v_booking.id, test_id, price_egp, result_hours
  from lab_prices where lab_id = p_lab and active and test_id = any (p_test_ids);

  return v_booking;
end $$;

revoke all on function public.create_booking(uuid, uuid, uuid[], timestamptz, boolean, text) from public, anon;
grant execute on function public.create_booking(uuid, uuid, uuid[], timestamptz, boolean, text) to authenticated;

-- ───────────── lab reviews ─────────────
create table public.lab_reviews (
  booking_id  uuid primary key references public.bookings (id) on delete cascade,
  lab_id      uuid not null references public.labs (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  stars       smallint not null check (stars between 1 and 5),
  comment     text check (char_length(comment) <= 500),
  created_at  timestamptz not null default now()
);
create index lab_reviews_lab_idx on public.lab_reviews (lab_id);

alter table public.lab_reviews enable row level security;
create policy "reviews: customer reads own" on public.lab_reviews for select using (customer_id = auth.uid());
create policy "reviews: lab staff read their lab" on public.lab_reviews for select using (public.is_lab_staff(lab_id));
create policy "reviews: admin reads all" on public.lab_reviews for select using (public.is_admin());

-- The customer rates a visit once it is checked in or completed. Rating again updates it.
create function public.rate_booking(p_booking uuid, p_stars integer, p_comment text default null)
returns public.lab_reviews
language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  r lab_reviews;
begin
  select * into b from bookings where id = p_booking and customer_id = auth.uid();
  if b.id is null then raise exception 'not_your_booking' using errcode = '42501'; end if;
  if b.status not in ('checked_in', 'completed') then raise exception 'not_visited_yet'; end if;
  if p_stars is null or p_stars not between 1 and 5 then raise exception 'bad_stars'; end if;
  insert into lab_reviews (booking_id, lab_id, customer_id, stars, comment)
  values (b.id, b.lab_id, b.customer_id, p_stars, nullif(btrim(p_comment), ''))
  on conflict (booking_id) do update set stars = excluded.stars, comment = excluded.comment, created_at = now()
  returning * into r;
  return r;
end $$;

revoke all on function public.rate_booking(uuid, integer, text) from public, anon;
grant execute on function public.rate_booking(uuid, integer, text) to authenticated;

-- Public average per lab (no names or comments), shown next to prices.
create function public.lab_ratings()
returns table (lab_id uuid, avg_stars numeric, reviews integer)
language sql stable security definer set search_path = public as $$
  select lab_id, round(avg(stars), 1), count(*)::int from lab_reviews group by lab_id;
$$;
revoke all on function public.lab_ratings() from public;
grant execute on function public.lab_ratings() to anon, authenticated;
