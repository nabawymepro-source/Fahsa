-- The app is now called Labby (لابي): booking codes start with LB- instead of FH-.
alter table public.bookings alter column code set default ('LB-' || nextval('public.booking_code_seq'));
-- Rename the existing (test) codes too, so every voucher reads the same.
update public.bookings set code = 'LB-' || substr(code, 4) where code like 'FH-%';
