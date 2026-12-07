-- RLS + RPC behaviour tests. Run after the migration and seed (see supabase/tests/run-local.sh).
-- Every check raises an exception on failure, so the script stops at the first broken rule.
\set ON_ERROR_STOP on

-- Two customers, one lab staff member (lab A), one admin.
insert into auth.users (id, phone, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', '+201000000001', null, '{"full_name":"أحمد"}'),
  ('22222222-2222-2222-2222-222222222222', '+201000000002', null, '{"full_name":"منى"}'),
  ('33333333-3333-3333-3333-333333333333', '+201000000003', 'staff-a@lab.test', '{}'),
  ('44444444-4444-4444-4444-444444444444', '+201000000004', 'admin@fahsa.test', '{}'),
  ('55555555-5555-5555-5555-555555555555', null, 'new-staff@lab.test', '{}');
update public.profiles set role = 'lab_staff' where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set role = 'admin'     where id = '44444444-4444-4444-4444-444444444444';
insert into public.lab_staff values ('00000000-0000-0000-0000-00000000000a', '33333333-3333-3333-3333-333333333333');

create or replace function pg_temp.act_as(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false);
  if u is null then set role anon; else set role authenticated; end if;
end $$;
create or replace function pg_temp.check(ok boolean, msg text) returns void language plpgsql as $$
begin if not ok then raise exception 'FAIL: %', msg; end if; raise notice 'ok  %', msg; end $$;

-- 1. Signup trigger created a profile and a "self" member.
select pg_temp.check((select count(*) from public.family_members where owner_id = '11111111-1111-1111-1111-111111111111' and relation = 'self') = 1,
  'signup creates a self family member');

-- 2. Anonymous visitors can compare prices (needed for the landing/search before login).
select pg_temp.act_as(null);
select pg_temp.check((select count(*) from public.compare_labs(array(select id from public.tests where code in ('CBC','VITD')), 'smouha')) = 3,
  'anon: compare CBC+VITD returns the 3 labs that offer both');
select pg_temp.check((select total_egp from public.compare_labs(array(select id from public.tests where code in ('CBC','VITD')), 'smouha') limit 1) = 620,
  'anon: cheapest total is 170+450 = 620');
select pg_temp.check((select count(*) from public.compare_labs(array(select id from public.tests where code in ('CBC','USABD')), 'smouha')) = 1,
  'anon: only the lab offering every requested test is returned');
select pg_temp.check((select count(*) from public.family_members) = 0, 'anon: sees no family members');
reset role;

-- 3. Customer A books for themself; price is computed server-side.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
create temp table a_booking as
  select * from public.create_booking('00000000-0000-0000-0000-00000000000a',
    (select id from public.family_members where relation = 'self'),
    array(select id from public.tests where code in ('CBC','VITD')));
select pg_temp.check((select total_egp from a_booking) = 620, 'customer: booking total = 620');
select pg_temp.check((select deposit_egp from a_booking) = 75, 'customer: deposit = 12% of 620 rounded up to 5 = 75');
select pg_temp.check(public.booking_deposit('00000000-0000-0000-0000-00000000000a', 620) = 75, 'customer: deposit shown before booking matches');
select pg_temp.check((select payment_claimed_at from public.claim_payment((select id from a_booking))) is not null, 'customer: can say they transferred');
select pg_temp.check((select status::text from a_booking) = 'pending_payment', 'customer: new booking is pending_payment');
select pg_temp.check((select code from a_booking) like 'LB-%', 'customer: booking gets an LB- code');
select pg_temp.check((select count(*) from public.booking_items) = 2, 'customer: sees own 2 booking items');
reset role;

-- 4. Customer B cannot see A's data and cannot book on A's family member.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.bookings) = 0, 'customer B: cannot see A''s booking');
select pg_temp.check((select count(*) from public.family_members) = 1, 'customer B: sees only own family');
do $$ begin
  perform public.create_booking('00000000-0000-0000-0000-00000000000a',
    (select id from public.family_members where owner_id = '11111111-1111-1111-1111-111111111111' limit 1),
    array(select id from public.tests where code = 'CBC'));
  raise exception 'FAIL: B booked on A''s member';
exception when others then
  if sqlerrm not like '%member_not_yours%' then raise; end if;
  raise notice 'ok  customer B: cannot book for someone else''s family member';
end $$;
do $$ begin
  update public.profiles set role = 'admin' where id = '22222222-2222-2222-2222-222222222222';
  if exists (select 1 from public.profiles where id = '22222222-2222-2222-2222-222222222222' and role = 'admin') then
    raise exception 'FAIL: customer promoted self to admin';
  end if;
  raise notice 'ok  customer B: cannot make self admin (silently filtered)';
exception when insufficient_privilege or check_violation then
  raise notice 'ok  customer B: cannot make self admin (rejected)';
end $$;
do $$ begin
  perform public.create_booking('00000000-0000-0000-0000-00000000000a',
    (select id from public.family_members where relation = 'self'),
    array(select id from public.tests where code = 'USABD'));
  raise exception 'FAIL: booked a test the lab does not offer';
exception when others then
  if sqlerrm not like '%test_not_offered%' then raise; end if;
  raise notice 'ok  customer B: cannot book a test the lab does not offer';
end $$;
reset role;

-- 5. Lab staff see an unpaid booking coming, but can't check it in until it is paid.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select pg_temp.check((select count(*) from public.bookings) = 1, 'lab: sees the unpaid booking');
do $$ begin
  perform public.check_in_voucher((select code from public.bookings limit 1));
  raise exception 'FAIL: lab checked in an unpaid booking';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
  raise notice 'ok  lab: cannot check in an unpaid booking';
end $$;
do $$ begin
  perform public.confirm_payment((select id from public.bookings limit 1), 'instapay', 'x');
  raise exception 'FAIL: lab staff confirmed a payment';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
  raise notice 'ok  lab: cannot confirm payments';
end $$;
reset role;

-- 6. Admin confirms the manual payment.
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select pg_temp.check((select status::text from public.confirm_payment((select id from a_booking), 'instapay', 'IP-123')) = 'paid',
  'admin: confirms payment → paid');
select pg_temp.check((select amount_egp from public.payments where booking_id = (select id from a_booking)) = 75, 'admin: payment row is the deposit');
reset role;

-- 7. Lab staff now sees it and checks in the voucher.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select pg_temp.check((select count(*) from public.bookings) = 1, 'lab: paid booking is visible');
select pg_temp.check((select status::text from public.check_in_voucher(lower((select code from a_booking)))) = 'checked_in',
  'lab: voucher check-in (case-insensitive code)');
do $$ begin
  perform public.check_in_voucher((select code from a_booking));
  raise exception 'FAIL: voucher used twice';
exception when others then
  if sqlerrm not like '%voucher_not_valid%' then raise; end if;
  raise notice 'ok  lab: same voucher cannot be used twice';
end $$;
insert into public.results (booking_id, member_id, file_path, uploaded_by)
  select id, member_id, 'results/demo.pdf', auth.uid() from a_booking;
select pg_temp.check(true, 'lab: can upload a result for its own checked-in booking');
reset role;

-- 7b. Lab dashboard: reception lookup shows the patient, completion requires a result.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select pg_temp.check((select member_name from public.lab_find_voucher((select code from a_booking))) = 'أحمد',
  'lab: voucher lookup shows the patient name');
select pg_temp.check((select count(*) from public.family_members where owner_id <> auth.uid()) = 1, 'lab: sees only the member of its own booking (besides its own family)');
select pg_temp.check((select status::text from public.complete_booking((select id from a_booking))) = 'completed',
  'lab: completes the booking after uploading the result');
update public.lab_prices set price_egp = 175 where lab_id = '00000000-0000-0000-0000-00000000000a' and test_id = (select id from public.tests where code = 'CBC');
select pg_temp.check((select price_egp from public.lab_prices where lab_id = '00000000-0000-0000-0000-00000000000a' and test_id = (select id from public.tests where code = 'CBC')) = 175,
  'lab: can update its own prices');
update public.lab_prices set price_egp = 1 where lab_id = '00000000-0000-0000-0000-00000000000b';
reset role;
select pg_temp.check((select min(price_egp) from public.lab_prices where lab_id = '00000000-0000-0000-0000-00000000000b') > 1,
  'lab: cannot change another lab''s prices');

-- 7c. A customer cannot use the lab functions.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.lab_find_voucher((select code from a_booking))) = 0,
  'customer B: voucher lookup returns nothing');
reset role;

-- 8. Customer sees the result; customer B does not.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select pg_temp.check((select count(*) from public.results) = 1, 'customer A: sees the result');
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.results) = 0, 'customer B: cannot see A''s result');
reset role;

-- 9. Admin tools.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
do $$ begin
  perform public.admin_link_staff('new-staff@lab.test', '00000000-0000-0000-0000-00000000000b');
  raise exception 'FAIL: customer linked staff';
exception when others then
  if sqlerrm not like '%admin_only%' then raise; end if;
  raise notice 'ok  customer: cannot use admin tools';
end $$;
reset role;

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select pg_temp.check((select count(*) from public.bookings b join public.family_members m on m.id = b.member_id) >= 1, 'admin: sees patient names on bookings');
select pg_temp.check(public.admin_link_staff('New-Staff@lab.test', '00000000-0000-0000-0000-00000000000b') = '55555555-5555-5555-5555-555555555555',
  'admin: links a staff account by email (case-insensitive)');
select pg_temp.check((select count(*) from public.admin_list_staff() where email = 'new-staff@lab.test') = 1, 'admin: staff list shows emails');
select pg_temp.check((select role::text from public.profiles where id = '55555555-5555-5555-5555-555555555555') = 'lab_staff', 'admin: linked user becomes lab_staff');
select pg_temp.check((select bookings from public.admin_settlement(current_date - 1, current_date + 1) where lab_id = '00000000-0000-0000-0000-00000000000a') = 1,
  'admin: settlement counts the checked-in booking');
select pg_temp.check((select commission_egp from public.admin_settlement(current_date - 1, current_date + 1) where lab_id = '00000000-0000-0000-0000-00000000000a') = 75,
  'admin: commission on a deposit booking = the deposit (75)');
select pg_temp.check((select payable_egp from public.admin_settlement(current_date - 1, current_date + 1) where lab_id = '00000000-0000-0000-0000-00000000000a') = 0,
  'admin: nothing owed to the lab (it collected the rest at reception)');
select public.admin_unlink_staff('55555555-5555-5555-5555-555555555555', '00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select role::text from public.profiles where id = '55555555-5555-5555-5555-555555555555') = 'customer', 'admin: unlinking the last lab returns the user to customer');
reset role;

-- 10. Cancel a paid booking → refund.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
create temp table b_booking as
  select * from public.create_booking('00000000-0000-0000-0000-00000000000b',
    (select id from public.family_members where relation = 'self'), array(select id from public.tests where code = 'CBC'));
reset role;
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select public.confirm_payment((select id from b_booking), 'wallet', 'VC-1');
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select status::text from public.cancel_booking((select id from b_booking))) = 'cancelled', 'customer B: cancels a paid booking');
reset role;
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select pg_temp.check((select status::text from public.admin_mark_refunded((select id from b_booking), 'VC-R1')) = 'refunded', 'admin: records the refund');
select pg_temp.check((select count(*) from public.payments where booking_id = (select id from b_booking) and status = 'refunded') = 1, 'admin: refund payment row written');
reset role;

-- 11. Notifications.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select pg_temp.check((select count(*) from public.notifications where kind = 'payment_confirmed') = 1, 'customer A: notified when payment is confirmed');
select pg_temp.check((select count(*) from public.notifications where kind = 'result_ready') = 1, 'customer A: notified when the result is ready');
update public.notifications set read_at = now();
select pg_temp.check((select count(*) from public.notifications where read_at is null) = 0, 'customer A: can mark own notifications read');
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.notifications where booking_id = (select id from a_booking)) = 0, 'customer B: cannot see A''s notifications');
create temp table c_booking as
  select * from public.create_booking('00000000-0000-0000-0000-00000000000b',
    (select id from public.family_members where relation = 'self'), array(select id from public.tests where code = 'CBC'));
reset role;

-- 12. Unpaid bookings expire after 24h (and only those).
update public.bookings set created_at = now() - interval '25 hours' where id = (select id from c_booking);
select pg_temp.check(public.expire_unpaid_bookings() = 1, 'expiry: cancels exactly the stale unpaid booking');
select pg_temp.check((select status::text from public.bookings where id = (select id from c_booking)) = 'cancelled', 'expiry: stale booking is cancelled');
select pg_temp.check((select count(*) from public.notifications where kind = 'booking_expired' and booking_id = (select id from c_booking)) = 1, 'expiry: customer is notified');
select pg_temp.check((select count(*) from public.notifications where kind = 'booking_expired' and booking_id = (select id from b_booking)) = 0, 'expiry: a customer''s own cancellation sends no expiry notice');
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
do $$ begin
  perform public.expire_unpaid_bookings();
  raise exception 'FAIL: customer ran expiry';
exception when insufficient_privilege then raise notice 'ok  customer: cannot run the expiry job';
end $$;
reset role;

-- 13. Payouts.
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select public.admin_record_payout('00000000-0000-0000-0000-00000000000a', current_date - 1, current_date + 1, 546, 'BANK-1');
select pg_temp.check((select paid_out_egp from public.admin_settlement(current_date - 1, current_date + 1) where lab_id = '00000000-0000-0000-0000-00000000000a') = 546,
  'admin: settlement shows the recorded payout');
reset role;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select pg_temp.check((select count(*) from public.lab_payouts) = 1, 'lab A: sees its own payout');
reset role;

-- 14. Account deletion requests.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select public.request_account_deletion();
select public.request_account_deletion();
select pg_temp.check((select count(*) from public.account_deletion_requests) = 1, 'customer: deletion request saved once and visible to its owner');
reset role;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select pg_temp.check((select count(*) from public.account_deletion_requests) = 0, 'other customer: cannot see someone else''s deletion request');
reset role;
select pg_temp.act_as(null);
do $$ begin
  perform public.request_account_deletion();
  raise exception 'FAIL: anonymous deletion request';
exception when insufficient_privilege then raise notice 'ok  anon: cannot request deletion';
end $$;
reset role;
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select pg_temp.check((select count(*) from public.account_deletion_requests) = 1, 'admin: sees deletion requests');
reset role;

-- 15. Visit time & home visit.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
create temp table v_booking as
  select * from public.create_booking('00000000-0000-0000-0000-00000000000a',
    (select id from public.family_members where relation = 'self'), array(select id from public.tests where code = 'CBC'),
    now() + interval '1 day', true, '  ١٢ شارع فوزي معاذ، سموحة ');
select pg_temp.check((select home_visit and home_address = '١٢ شارع فوزي معاذ، سموحة' and visit_at > now() from v_booking), 'customer: home visit with time and trimmed address');
do $$ begin
  perform public.create_booking('00000000-0000-0000-0000-00000000000b',
    (select id from public.family_members where relation = 'self'), array(select id from public.tests where code = 'CBC'), null, true, 'x');
  raise exception 'FAIL: home visit at a lab without it';
exception when others then if sqlerrm not like '%no_home_visit%' then raise; end if; raise notice 'ok  customer: no home visit where the lab does not offer it';
end $$;
do $$ begin
  perform public.create_booking('00000000-0000-0000-0000-00000000000a',
    (select id from public.family_members where relation = 'self'), array(select id from public.tests where code = 'CBC'), null, true, '  ');
  raise exception 'FAIL: home visit without address';
exception when others then if sqlerrm not like '%address_required%' then raise; end if; raise notice 'ok  customer: home visit needs an address';
end $$;
do $$ begin
  perform public.create_booking('00000000-0000-0000-0000-00000000000a',
    (select id from public.family_members where relation = 'self'), array(select id from public.tests where code = 'CBC'), now() - interval '1 day');
  raise exception 'FAIL: visit in the past';
exception when others then if sqlerrm not like '%bad_visit_time%' then raise; end if; raise notice 'ok  customer: visit time cannot be in the past';
end $$;
-- 16. Reviews.
do $$ begin
  perform public.rate_booking((select id from v_booking), 5, 'x');
  raise exception 'FAIL: rated before visiting';
exception when others then if sqlerrm not like '%not_visited_yet%' then raise; end if; raise notice 'ok  customer: cannot rate before the visit';
end $$;
reset role;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select public.rate_booking((select id from a_booking), 4, ' كويس ');
select public.rate_booking((select id from a_booking), 5, 'ممتاز');
select pg_temp.check((select count(*) from public.lab_reviews) = 1 and (select stars from public.lab_reviews) = 5, 'customer A: rates a completed visit, rating again updates it');
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.lab_reviews) = 0, 'customer B: cannot read A''s review');
do $$ begin
  perform public.rate_booking((select id from a_booking), 1, 'x');
  raise exception 'FAIL: rated someone else''s booking';
exception when insufficient_privilege then raise notice 'ok  customer B: cannot rate A''s booking';
end $$;
reset role;
select pg_temp.act_as(null);
select pg_temp.check((select avg_stars from public.lab_ratings() where lab_id = '00000000-0000-0000-0000-00000000000a') = 5, 'anon: sees the average rating only');
select pg_temp.check((select count(*) from public.lab_reviews) = 0, 'anon: cannot read reviews');
reset role;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select pg_temp.check((select count(*) from public.lab_reviews) = 1, 'lab A staff: reads reviews of its lab');
reset role;

-- 17. Usual prices, public reviews, prescriptions.
update public.lab_prices set list_price_egp = price_egp + 100 where lab_id = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  update public.lab_prices set list_price_egp = price_egp - 1 where lab_id = '00000000-0000-0000-0000-00000000000a';
  raise exception 'FAIL: usual price below ours';
exception when check_violation then raise notice 'ok  usual price can never be below the Labby price';
end $$;
select pg_temp.act_as(null);
select pg_temp.check((select list_total_egp - total_egp from public.compare_labs(array(select id from public.tests where code in ('CBC','VITD')), 'smouha')
  where lab_id = '00000000-0000-0000-0000-00000000000a') = 200, 'anon: compare returns the usual total (2 tests × 100 more)');
select pg_temp.check((select first_name from public.lab_reviews_public('00000000-0000-0000-0000-00000000000a') limit 1) = 'أحمد'
  and (select comment from public.lab_reviews_public('00000000-0000-0000-0000-00000000000a') limit 1) = 'ممتاز', 'anon: reads public reviews with the first name only');
select pg_temp.check((select n from public.lab_rating_breakdown('00000000-0000-0000-0000-00000000000a') where stars = 5) = 1, 'anon: reads the stars breakdown');
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
insert into public.prescriptions (owner_id, file_path, note) values ('22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222/rx.jpg', 'للوالدة');
select pg_temp.check((select count(*) from public.prescriptions) = 1, 'customer B: sends a prescription and sees it');
do $$ begin
  insert into public.prescriptions (owner_id, file_path) values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111/rx.jpg');
  raise exception 'FAIL: prescription in someone else''s folder';
exception when insufficient_privilege then raise notice 'ok  customer B: cannot point a prescription at another user''s folder';
end $$;
do $$ begin
  insert into public.prescriptions (owner_id, file_path, status) values ('22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222/b.jpg', 'replied');
  raise exception 'FAIL: customer set a reply status';
exception when insufficient_privilege then raise notice 'ok  customer B: cannot mark own prescription as replied';
end $$;
do $$ begin
  perform public.admin_reply_prescription((select id from public.prescriptions limit 1), 'x', '{}');
  raise exception 'FAIL: customer replied';
exception when others then if sqlerrm not like '%admin_only%' then raise; end if; raise notice 'ok  customer B: cannot reply to prescriptions';
end $$;
reset role;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select pg_temp.check((select count(*) from public.prescriptions) = 0, 'customer A: cannot see B''s prescription');
reset role;
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select public.admin_reply_prescription((select id from public.prescriptions limit 1), 'فيها تحليلين', array(select id from public.tests where code in ('CBC','VITD')));
select pg_temp.check((select status from public.prescriptions limit 1) = 'replied' and (select cardinality(test_ids) from public.prescriptions limit 1) = 2, 'admin: replies with the tests');
do $$ begin
  perform public.admin_reply_prescription((select id from public.prescriptions limit 1), 'رد تاني', '{}');
  raise exception 'FAIL: replied twice';
exception when others then if sqlerrm not like '%already_replied%' then raise; end if; raise notice 'ok  admin: cannot reply twice to the same prescription';
end $$;
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.notifications where kind = 'prescription_replied') = 1, 'customer B: gets a notification for the reply');
reset role;

-- 18. Periodic check-ups («متابعة العيلة»).
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
insert into public.checkup_reminders (member_id, test_id, every_months, last_done_on)
values ((select id from public.family_members where relation = 'self'), (select id from public.tests where code = 'HBA1C'), 3, current_date - 88);
select pg_temp.check((select next_due_on from public.checkup_reminders) = ((current_date - 88) + interval '3 months')::date,
  'customer B: adds a 3-month follow-up and the next date is worked out');
do $$ begin
  insert into public.checkup_reminders (member_id, test_id, every_months, last_done_on)
  values ((select id from public.family_members where owner_id = '11111111-1111-1111-1111-111111111111' limit 1), (select id from public.tests where code = 'CBC'), 6, current_date);
  raise exception 'FAIL: follow-up on someone else''s family member';
exception when insufficient_privilege then raise notice 'ok  customer B: cannot add a follow-up for A''s family';
end $$;
do $$ begin
  insert into public.checkup_reminders (member_id, test_id, every_months, last_done_on)
  values ((select id from public.family_members where relation = 'self'), (select id from public.tests where code = 'CBC'), 6, current_date + 3);
  raise exception 'FAIL: last done in the future';
exception when others then if sqlerrm not like '%future_date%' then raise; end if; raise notice 'ok  customer B: last done date cannot be in the future';
end $$;
do $$ begin
  insert into public.checkup_reminders (member_id, test_id, every_months, last_done_on)
  values ((select id from public.family_members where relation = 'self'), (select id from public.tests where code = 'CBC'), 5, current_date);
  raise exception 'FAIL: odd repeat';
exception when check_violation then raise notice 'ok  customer B: repeat is 1, 2, 3, 4, 6 or 12 months';
end $$;
reset role;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select pg_temp.check((select count(*) from public.checkup_reminders) = 0, 'customer A: cannot see B''s follow-ups');
reset role;
select pg_temp.check(public.notify_due_checkups() = 1, 'a follow-up due within a week gets a reminder');
select pg_temp.check(public.notify_due_checkups() = 0, 'and only one per due date');
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.notifications where kind = 'checkup_due' and title_ar like 'معاد %') = 1, 'customer B: sees the reminder notification');
reset role;
-- Doing the test through Labby restarts the follow-up from the visit day.
insert into public.bookings (id, customer_id, member_id, lab_id, total_egp, commission_pct)
values ('bbbbbbbb-0000-0000-0000-000000000018', '22222222-2222-2222-2222-222222222222',
        (select id from public.family_members where owner_id = '22222222-2222-2222-2222-222222222222' and relation = 'self'),
        '00000000-0000-0000-0000-00000000000a', 240, 12);
insert into public.booking_items (booking_id, test_id, price_egp, result_hours)
values ('bbbbbbbb-0000-0000-0000-000000000018', (select id from public.tests where code = 'HBA1C'), 240, 12);
update public.bookings set status = 'checked_in', checked_in_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000018';
select pg_temp.check((select last_done_on from public.checkup_reminders) = (now() at time zone 'Africa/Cairo')::date
  and (select notified_for from public.checkup_reminders) is null, 'check-in moves the follow-up on and re-arms the reminder');

\echo ALL RLS TESTS PASSED
