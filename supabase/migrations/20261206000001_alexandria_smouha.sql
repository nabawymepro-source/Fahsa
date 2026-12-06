-- Launch moves to Alexandria: Smouha & Sidi Gaber is the first active area.
-- Nasr City and Faisal stay in the table (inactive) so they can be switched back on later.
insert into public.areas (id, name_ar, active) values
  ('smouha', 'سموحة وسيدي جابر', true)
on conflict (id) do update set name_ar = excluded.name_ar, active = true;

update public.areas set active = false where id in ('nasr_city', 'faisal');
