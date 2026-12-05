-- Lab dashboard support: reception sees the patient's name, the lab marks a booking complete
-- after uploading the result, and result files live in a private storage bucket.

-- Lab staff can read the family member of a paid booking at their own lab (name at reception).
create policy family_lab_read on public.family_members for select
  using (exists (
    select 1 from public.bookings b
    where b.member_id = family_members.id
      and b.status in ('paid', 'checked_in', 'completed')
      and public.is_lab_staff(b.lab_id)
  ));

-- Look up a voucher before checking it in (shows who/what at reception). Only the booking's lab can see it.
create or replace function public.lab_find_voucher(p_code text)
returns table (booking_id uuid, code text, status public.booking_status, total_egp integer,
               member_name text, birth_date date, tests text[], paid_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  select b.id, b.code, b.status, b.total_egp, m.full_name, m.birth_date,
         array(select t.name_ar from booking_items i join tests t on t.id = i.test_id where i.booking_id = b.id order by t.name_ar),
         b.paid_at
  from bookings b join family_members m on m.id = b.member_id
  where b.code = upper(trim(p_code)) and is_lab_staff(b.lab_id);
end $$;

-- After the result file is uploaded and recorded, the lab closes the booking.
create or replace function public.complete_booking(p_booking uuid) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare v bookings;
begin
  select * into v from bookings where id = p_booking;
  if v.id is null or not is_lab_staff(v.lab_id) then raise exception 'wrong_lab'; end if;
  if v.status <> 'checked_in' then raise exception 'not_checked_in'; end if;
  if not exists (select 1 from results where booking_id = v.id) then raise exception 'no_result_uploaded'; end if;
  update bookings set status = 'completed', completed_at = now() where id = v.id returning * into v;
  return v;
end $$;

revoke all on function public.lab_find_voucher(text) from public, anon;
revoke all on function public.complete_booking(uuid) from public, anon;
grant execute on function public.lab_find_voucher(text) to authenticated;
grant execute on function public.complete_booking(uuid) to authenticated;

-- Private bucket for result files. Path: <lab_id>/<booking_id>/<file>.
-- Guarded so the migration also runs on plain Postgres (local tests) where the storage schema is absent.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('results', 'results', false) on conflict (id) do nothing;

    execute $p$
      create policy results_lab_upload on storage.objects for insert to authenticated
      with check (bucket_id = 'results' and public.is_lab_staff(((storage.foldername(name))[1])::uuid))
    $p$;
    execute $p$
      create policy results_lab_read on storage.objects for select to authenticated
      using (bucket_id = 'results' and public.is_lab_staff(((storage.foldername(name))[1])::uuid))
    $p$;
    execute $p$
      create policy results_family_read on storage.objects for select to authenticated
      using (bucket_id = 'results' and exists (
        select 1 from public.results r join public.family_members m on m.id = r.member_id
        where r.file_path = storage.objects.name and m.owner_id = auth.uid()))
    $p$;
  end if;
end $$;
