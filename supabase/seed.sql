-- Seed data for local development ONLY. Lab names and prices are placeholders, not real quotes.
insert into public.areas (id, name_ar, active) values
  ('smouha',    'سموحة وسيدي جابر', true),
  ('nasr_city', 'مدينة نصر', false),
  ('faisal',    'فيصل والهرم', false)
on conflict (id) do update set name_ar = excluded.name_ar, active = excluded.active;

insert into public.tests (code, name_ar, name_en, kind, prep_ar, popular) values
  ('CBC',   'صورة دم كاملة',        'Complete Blood Count', 'lab', null,            true),
  ('FBS',   'سكر صائم',             'Fasting Blood Sugar',  'lab', 'صيام ٨ ساعات',   false),
  ('HBA1C', 'سكر تراكمي',           'HbA1c',                'lab', null,            true),
  ('VITD',  'فيتامين د',            '25-OH Vitamin D',      'lab', null,            true),
  ('B12',   'فيتامين B12',          'Vitamin B12',          'lab', null,            false),
  ('TSH',   'غدة درقية TSH',        'TSH',                  'lab', null,            true),
  ('LIPID', 'دهون كاملة',           'Lipid Profile',        'lab', 'صيام ١٢ ساعة',  false),
  ('USABD', 'سونار بطن وحوض',       'Abdomen & Pelvis US',  'radiology', 'مثانة مليانة', true);

insert into public.labs (id, name_ar, kind, area_id, address_ar, hours_ar, home_visit, commission_pct, active) values
  ('00000000-0000-0000-0000-00000000000a', 'معمل (أ) – مثال', 'lab',  'smouha', '[العنوان]', '٨ ص – ١٠ م', true,  12, true),
  ('00000000-0000-0000-0000-00000000000b', 'معمل (ب) – مثال', 'lab',  'smouha', '[العنوان]', '٩ ص – ٩ م',  false, 10, true),
  ('00000000-0000-0000-0000-00000000000c', 'مركز (ج) – مثال', 'both', 'smouha', '[العنوان]', '٢٤ ساعة',    false, 10, true);

insert into public.lab_prices (lab_id, test_id, price_egp, result_hours)
select l.id, t.id, p.price, p.hours
from (values
  ('00000000-0000-0000-0000-00000000000a'::uuid, 'CBC',   170, 6),
  ('00000000-0000-0000-0000-00000000000a'::uuid, 'VITD',  450, 24),
  ('00000000-0000-0000-0000-00000000000a'::uuid, 'HBA1C', 240, 12),
  ('00000000-0000-0000-0000-00000000000a'::uuid, 'TSH',   210, 24),
  ('00000000-0000-0000-0000-00000000000b'::uuid, 'CBC',   185, 4),
  ('00000000-0000-0000-0000-00000000000b'::uuid, 'VITD',  600, 12),
  ('00000000-0000-0000-0000-00000000000b'::uuid, 'HBA1C', 220, 6),
  ('00000000-0000-0000-0000-00000000000c'::uuid, 'CBC',   210, 12),
  ('00000000-0000-0000-0000-00000000000c'::uuid, 'VITD',  700, 48),
  ('00000000-0000-0000-0000-00000000000c'::uuid, 'USABD', 380, 2)
) as p(lab, code, price, hours)
join public.labs l on l.id = p.lab
join public.tests t on t.code = p.code;
