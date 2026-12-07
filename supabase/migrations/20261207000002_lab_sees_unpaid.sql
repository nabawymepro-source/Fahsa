-- Labs also see bookings that are still waiting for payment, so they know what's coming.
-- Check-in still refuses anything that isn't paid (check_in_voucher), so nothing can be done on an unpaid booking.
drop policy if exists bookings_lab on public.bookings;
create policy bookings_lab on public.bookings for select
  using (public.is_lab_staff(lab_id) and status in ('pending_payment', 'paid', 'checked_in', 'completed'));

drop policy if exists family_lab_read on public.family_members;
create policy family_lab_read on public.family_members for select
  using (exists (
    select 1 from public.bookings b
    where b.member_id = family_members.id
      and b.status in ('pending_payment', 'paid', 'checked_in', 'completed')
      and public.is_lab_staff(b.lab_id)
  ));
