-- Ready-made bundles ("باقات") customers book in one tap. A package is a list of test codes;
-- the app resolves them to tests and compares labs that offer all of them.
create table public.packages (
  id          text primary key,              -- 'checkup', 'diabetes'
  name_ar     text not null,
  desc_ar     text not null,
  test_codes  text[] not null,
  sort        integer not null default 0,
  active      boolean not null default true
);
alter table public.packages enable row level security;
create policy packages_read on public.packages for select using (active or public.is_admin());
create policy packages_admin on public.packages for all using (public.is_admin()) with check (public.is_admin());
grant select on public.packages to anon, authenticated;

-- Starting set; a doctor should review the contents before launch.
insert into public.packages (id, name_ar, desc_ar, test_codes, sort) values
  ('checkup',   'فحص شامل',          'اطمّن على صحتك العامة مرة في السنة',     array['CBC','FBS','HBA1C','LFT','KFT','LIPID','TSH','URINE'], 1),
  ('elderly',   'فحص كبار السن',      'متابعة دورية للوالدين',                   array['CBC','HBA1C','KFT','LFT','LIPID','VITD','B12','UA'], 2),
  ('fatigue',   'فحص التعب والأنيميا', 'لو حاسس بإرهاق أو دوخة على طول',          array['CBC','FERR','B12','VITD','TSH'], 3),
  ('diabetes',  'متابعة السكر',       'للي عنده سكر أو في عيلته',                array['FBS','HBA1C','KFT','LIPID','URINE'], 4),
  ('premarital','فحص قبل الجواز',     'التحاليل الأساسية قبل كتب الكتاب',        array['CBC','HBSAG','HCV','FBS'], 5);
