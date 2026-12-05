-- Security hardening (from the Supabase security advisor):
-- trigger functions must never be callable through /rest/v1/rpc. Triggers still fire, because
-- PostgreSQL checks EXECUTE on a trigger function only when the trigger is created.
revoke execute on function public.handle_new_user()           from public, anon, authenticated;
revoke execute on function public.notify_on_booking_change()  from public, anon, authenticated;

-- my_role() is only used by the profiles update policy (signed-in users).
revoke execute on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;

-- is_admin() / is_lab_staff() stay executable by anon and authenticated on purpose: RLS policies on
-- labs and lab_prices call them for every visitor (anonymous price comparison). They only answer
-- "is the caller admin / staff of this lab", which is always false for an anonymous caller.
