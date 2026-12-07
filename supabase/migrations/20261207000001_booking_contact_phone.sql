-- Labs need the customer's phone to arrange home visits and reach no-shows.
-- Profiles are private to their owner, so the phone is copied onto the booking when it is made.
alter table public.bookings add column if not exists contact_phone text;

create or replace function public.set_booking_contact_phone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.contact_phone is null then
    select phone into new.contact_phone from profiles where id = new.customer_id;
  end if;
  return new;
end $$;
revoke all on function public.set_booking_contact_phone() from public, anon, authenticated;

drop trigger if exists bookings_contact_phone on public.bookings;
create trigger bookings_contact_phone before insert on public.bookings
  for each row execute function public.set_booking_contact_phone();

update public.bookings b set contact_phone = p.phone from public.profiles p where p.id = b.customer_id and b.contact_phone is null;
