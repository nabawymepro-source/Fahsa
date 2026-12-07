-- A prescription gets one reply. A second click (or a second admin in another tab) must not
-- overwrite the first answer or send the customer a second notification.
create or replace function public.admin_reply_prescription(p_id uuid, p_reply text, p_test_ids uuid[])
returns public.prescriptions
language plpgsql security definer set search_path = public as $$
declare v prescriptions;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  if coalesce(btrim(p_reply), '') = '' and coalesce(cardinality(p_test_ids), 0) = 0 then raise exception 'reply_required'; end if;
  update prescriptions
     set status = 'replied', reply_ar = nullif(btrim(p_reply), ''), test_ids = coalesce(p_test_ids, '{}'), replied_at = now()
   where id = p_id and status = 'new'
  returning * into v;
  if v.id is null then
    if exists (select 1 from prescriptions where id = p_id) then raise exception 'already_replied'; end if;
    raise exception 'not_found';
  end if;
  insert into notifications (user_id, kind, title_ar, body_ar)
  values (v.owner_id, 'prescription_replied', 'ردّينا على الروشتة', 'افتح «روشتاتي» عشان تشوف التحاليل وتقارن أسعارها.');
  return v;
end $$;
revoke all on function public.admin_reply_prescription(uuid, text, uuid[]) from public, anon;
grant execute on function public.admin_reply_prescription(uuid, text, uuid[]) to authenticated;
