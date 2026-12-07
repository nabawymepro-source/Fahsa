-- Market parity for labs and scans: the lab's usual price next to ours, public reviews on the lab page,
-- and prescriptions sent inside the app (our team replies with the tests in them).

-- ───────────── 1) the lab's usual (walk-in) price, shown struck through next to ours ─────────────
alter table public.lab_prices
  add column list_price_egp integer check (list_price_egp is null or list_price_egp >= price_egp);

drop function public.compare_labs(uuid[], text);
create function public.compare_labs(p_test_ids uuid[], p_area text)
returns table (lab_id uuid, name_ar text, address_ar text, hours_ar text, lat double precision, lng double precision,
               home_visit boolean, total_egp integer, result_hours integer,
               list_total_egp integer, kind public.provider_kind, phone text)
language sql stable security invoker set search_path = public as $$
  select l.id, l.name_ar, l.address_ar, l.hours_ar, l.lat, l.lng, l.home_visit,
         sum(p.price_egp)::int, max(p.result_hours)::int,
         sum(coalesce(p.list_price_egp, p.price_egp))::int, l.kind, l.phone
  from labs l
  join lab_prices p on p.lab_id = l.id and p.active and p.test_id = any (p_test_ids)
  where l.active and l.area_id = p_area
  group by l.id
  having count(distinct p.test_id) = cardinality(p_test_ids)
  order by 8 asc;
$$;
grant execute on function public.compare_labs(uuid[], text) to anon, authenticated;

-- ───────────── 2) public reviews: stars, comment, date and the first name only ─────────────
create function public.lab_reviews_public(p_lab uuid)
returns table (stars smallint, comment text, created_at timestamptz, first_name text)
language sql stable security definer set search_path = public as $$
  select r.stars, r.comment, r.created_at,
         case when coalesce(split_part(btrim(p.full_name), ' ', 1), '') in ('', 'أنا') then 'عميل'
              else split_part(btrim(p.full_name), ' ', 1) end
  from lab_reviews r left join profiles p on p.id = r.customer_id
  where r.lab_id = p_lab
  order by r.created_at desc
  limit 50;
$$;
revoke all on function public.lab_reviews_public(uuid) from public;
grant execute on function public.lab_reviews_public(uuid) to anon, authenticated;

create function public.lab_rating_breakdown(p_lab uuid)
returns table (stars smallint, n integer)
language sql stable security definer set search_path = public as $$
  select stars, count(*)::int from lab_reviews where lab_id = p_lab group by stars;
$$;
revoke all on function public.lab_rating_breakdown(uuid) from public;
grant execute on function public.lab_rating_breakdown(uuid) to anon, authenticated;

-- ───────────── 3) prescriptions sent in the app ─────────────
create table public.prescriptions (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  file_path   text not null,                       -- <owner_id>/<file> in the private 'prescriptions' bucket
  note        text check (char_length(note) <= 300),
  status      text not null default 'new' check (status in ('new', 'replied')),
  reply_ar    text check (char_length(reply_ar) <= 500),
  test_ids    uuid[] not null default '{}',
  created_at  timestamptz not null default now(),
  replied_at  timestamptz
);
create index prescriptions_owner_idx on public.prescriptions (owner_id, created_at desc);
create index prescriptions_status_idx on public.prescriptions (status, created_at);
alter table public.prescriptions enable row level security;
create policy prescriptions_owner_read on public.prescriptions for select using (owner_id = auth.uid());
create policy prescriptions_owner_add on public.prescriptions for insert
  with check (owner_id = auth.uid() and status = 'new' and reply_ar is null and test_ids = '{}' and replied_at is null
              and split_part(file_path, '/', 1) = auth.uid()::text);
create policy prescriptions_admin on public.prescriptions for all using (public.is_admin()) with check (public.is_admin());

-- Our team answers with a note and/or the tests found, and the customer gets a notification.
create function public.admin_reply_prescription(p_id uuid, p_reply text, p_test_ids uuid[])
returns public.prescriptions
language plpgsql security definer set search_path = public as $$
declare v prescriptions;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  if coalesce(btrim(p_reply), '') = '' and coalesce(cardinality(p_test_ids), 0) = 0 then raise exception 'reply_required'; end if;
  update prescriptions
     set status = 'replied', reply_ar = nullif(btrim(p_reply), ''), test_ids = coalesce(p_test_ids, '{}'), replied_at = now()
   where id = p_id
  returning * into v;
  if v.id is null then raise exception 'not_found'; end if;
  insert into notifications (user_id, kind, title_ar, body_ar)
  values (v.owner_id, 'prescription_replied', 'ردّينا على الروشتة', 'افتح «روشتاتي» عشان تشوف التحاليل وتقارن أسعارها.');
  return v;
end $$;
revoke all on function public.admin_reply_prescription(uuid, text, uuid[]) from public, anon;
grant execute on function public.admin_reply_prescription(uuid, text, uuid[]) to authenticated;

-- Private bucket for the photos. Path: <owner_id>/<file>. Guarded for plain Postgres (local tests).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('prescriptions', 'prescriptions', false) on conflict (id) do nothing;
    execute $p$
      create policy prescriptions_owner_upload on storage.objects for insert to authenticated
      with check (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text)
    $p$;
    execute $p$
      create policy prescriptions_owner_or_admin_read on storage.objects for select to authenticated
      using (bucket_id = 'prescriptions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))
    $p$;
  end if;
end $$;

-- Test labs only (removed with them): a usual price ~35% above ours, so the strike-through shows in trials.
update public.lab_prices p set list_price_egp = (ceil(p.price_egp * 1.35 / 5.0) * 5)::int
from public.labs l where l.id = p.lab_id and l.name_ar like '%تجريبي%' and p.list_price_egp is null;
