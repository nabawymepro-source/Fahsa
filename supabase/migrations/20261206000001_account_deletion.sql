-- Account deletion requests (Google Play and the App Store require an in-app way to delete an account).
-- The customer asks from the app; an admin finishes it within 30 days (from the Supabase dashboard
-- for now), keeping paid bookings that accounting still needs.

create table public.account_deletion_requests (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  requested_at  timestamptz not null default now()
);

alter table public.account_deletion_requests enable row level security;

create policy "deletion: owner reads own request" on public.account_deletion_requests
  for select using (user_id = auth.uid());
create policy "deletion: admin reads all" on public.account_deletion_requests
  for select using (public.is_admin());

-- Called by the signed-in customer. Idempotent.
create function public.request_account_deletion()
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  insert into public.account_deletion_requests (user_id) values (auth.uid())
  on conflict (user_id) do nothing;
end $$;

revoke execute on function public.request_account_deletion() from public, anon;
grant execute on function public.request_account_deletion() to authenticated;
