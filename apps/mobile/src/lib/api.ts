// Single data API for the app. With Supabase keys it talks to the real backend (RLS + RPCs in
// supabase/migrations); without keys it runs on in-memory sample data so the UI can be previewed.
import { isDemo, supabase } from './supabase';
import type {
  AppNotification,
  Booking,
  Checkup,
  LabInfo,
  LabItem,
  LabQuote,
  Member,
  Package,
  PaymentMethod,
  Prescription,
  Relation,
  ResultItem,
  Review,
  Test,
  VisitChoice,
} from './types';

export const AREA = 'smouha';
export const AREA_NAME = 'سموحة وسيدي جابر';

// ───────────────────────── demo data (mirrors supabase/seed.sql) ─────────────────────────
const demoTests: Test[] = [
  { id: 't-cbc', code: 'CBC', name_ar: 'صورة دم كاملة', name_en: 'Complete Blood Count', kind: 'lab', prep_ar: null, popular: true },
  { id: 't-fbs', code: 'FBS', name_ar: 'سكر صائم', name_en: 'Fasting Blood Sugar', kind: 'lab', prep_ar: 'صيام ٨ ساعات', popular: false },
  { id: 't-a1c', code: 'HBA1C', name_ar: 'سكر تراكمي', name_en: 'HbA1c', kind: 'lab', prep_ar: null, popular: true },
  { id: 't-vitd', code: 'VITD', name_ar: 'فيتامين د', name_en: '25-OH Vitamin D', kind: 'lab', prep_ar: null, popular: true },
  { id: 't-b12', code: 'B12', name_ar: 'فيتامين B12', name_en: 'Vitamin B12', kind: 'lab', prep_ar: null, popular: false },
  { id: 't-tsh', code: 'TSH', name_ar: 'غدة درقية TSH', name_en: 'TSH', kind: 'lab', prep_ar: null, popular: true },
  { id: 't-us', code: 'USABD', name_ar: 'سونار بطن وحوض', name_en: 'Abdomen & Pelvis US', kind: 'radiology', prep_ar: 'مثانة مليانة', popular: true },
];
const demoLabs: LabInfo[] = [
  { id: 'lab-a', name_ar: 'معمل (أ) – مثال', address_ar: '[العنوان]، سموحة', hours_ar: '٨ ص – ١٠ م', home_visit: true, phone: null, lat: 31.216, lng: 29.944, kind: 'lab' },
  { id: 'lab-b', name_ar: 'معمل (ب) – مثال', address_ar: '[العنوان]، سيدي جابر', hours_ar: '٩ ص – ٩ م', home_visit: false, phone: null, lat: 31.2205, lng: 29.9395, kind: 'lab' },
  { id: 'lab-c', name_ar: 'مركز (ج) – مثال', address_ar: '[العنوان]، سموحة', hours_ar: '٢٤ ساعة', home_visit: false, phone: null, lat: 31.21, lng: 29.952, kind: 'radiology' },
];
/** Sample «usual» price: about a third above ours, rounded to 5 (like the trial labs in the database). */
const demoList = (price: number) => Math.ceil((price * 1.35) / 5) * 5;
const demoPrices: { lab: string; test: string; price: number; hours: number }[] = [
  { lab: 'lab-a', test: 't-cbc', price: 170, hours: 6 },
  { lab: 'lab-a', test: 't-vitd', price: 450, hours: 24 },
  { lab: 'lab-a', test: 't-a1c', price: 240, hours: 12 },
  { lab: 'lab-a', test: 't-tsh', price: 210, hours: 24 },
  { lab: 'lab-b', test: 't-cbc', price: 185, hours: 4 },
  { lab: 'lab-b', test: 't-vitd', price: 600, hours: 12 },
  { lab: 'lab-b', test: 't-a1c', price: 220, hours: 6 },
  { lab: 'lab-c', test: 't-cbc', price: 210, hours: 12 },
  { lab: 'lab-c', test: 't-vitd', price: 700, hours: 48 },
  { lab: 'lab-c', test: 't-us', price: 380, hours: 2 },
];
let demoMembers: Member[] = [{ id: 'm-self', full_name: 'أنا', relation: 'self', birth_date: null, sex: null }];
let demoBookings: Booking[] = [];
let demoSeq = 1001;
const demoRatings: Record<string, { avg_stars: number; reviews: number }> = { 'lab-a': { avg_stars: 4.7, reviews: 23 }, 'lab-b': { avg_stars: 4.3, reviews: 9 } };

// ───────────────────────── helpers ─────────────────────────
function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(friendlyError(error.message));
}

export function friendlyError(message: string): string {
  if (message.includes('member_not_yours')) return 'الفرد ده مش في ملف عيلتك.';
  if (message.includes('test_not_offered')) return 'المعمل ده مش بيعمل كل التحاليل اللي اخترتها.';
  if (message.includes('lab_unavailable')) return 'المعمل ده مش متاح دلوقتي.';
  if (message.includes('not_authenticated')) return 'لازم تسجّل دخول الأول.';
  if (message.includes('cannot_cancel')) return 'الحجز ده مينفعش يتلغي دلوقتي.';
  if (message.includes('bad_visit_time')) return 'اختار ميعاد في خلال الشهر الجاي.';
  if (message.includes('no_home_visit')) return 'المعمل ده مش بيعمل زيارات منزلية.';
  if (message.includes('address_required')) return 'اكتب العنوان عشان الزيارة المنزلية.';
  if (message.includes('not_visited_yet')) return 'تقدر تقيّم بعد ما تعمل الفحص.';
  if (message.includes('future_date')) return 'آخر مرة مينفعش تكون في المستقبل.';
  if (message.includes('checkup_reminders_member_id_test_id_key')) return 'المتابعة دي متسجّلة بالفعل للفرد ده.';
  if (message.includes('Payload too large') || message.includes('exceeded the maximum')) return 'الصورة كبيرة قوي. جرّب صورة أصغر.';
  return 'حصلت مشكلة. جرّب تاني بعد شوية.';
}

// ───────────────────────── API ─────────────────────────
export async function listTests(): Promise<Test[]> {
  if (isDemo) {
    return demoTests.map((t) => {
      const rows = demoPrices.filter((p) => p.test === t.id);
      return withPrices(t, rows.map((p) => ({ lab_id: p.lab, price_egp: p.price, list_price_egp: demoList(p.price) })));
    });
  }
  const { data, error } = await supabase!
    .from('tests')
    .select('id, code, name_ar, name_en, kind, prep_ar, popular, lab_prices(lab_id, price_egp, list_price_egp, active)');
  fail(error);
  return (data ?? []).map((t: any) => {
    const { lab_prices, ...rest } = t;
    return withPrices(rest, (lab_prices ?? []).filter((p: any) => p.active !== false));
  });
}

function withPrices(t: Test, rows: { lab_id: string; price_egp: number; list_price_egp: number | null }[]): Test {
  const cheapest = rows.reduce<(typeof rows)[number] | null>((a, r) => (!a || r.price_egp < a.price_egp ? r : a), null);
  return {
    ...t,
    from_egp: cheapest?.price_egp ?? null,
    from_list_egp: cheapest?.list_price_egp && cheapest.list_price_egp > cheapest.price_egp ? cheapest.list_price_egp : null,
    by_lab: Object.fromEntries(rows.map((p) => [p.lab_id, p.price_egp])),
    list_by_lab: Object.fromEntries(rows.filter((p) => p.list_price_egp != null).map((p) => [p.lab_id, p.list_price_egp as number])),
  };
}

const demoPackages = [
  { id: 'checkup', name_ar: 'فحص شامل', desc_ar: 'اطمّن على صحتك العامة مرة في السنة', test_codes: ['CBC', 'HBA1C', 'TSH', 'VITD'] },
  { id: 'elderly', name_ar: 'فحص كبار السن', desc_ar: 'متابعة دورية للوالدين', test_codes: ['CBC', 'HBA1C', 'VITD'] },
  { id: 'fatigue', name_ar: 'فحص التعب والأنيميا', desc_ar: 'لو حاسس بإرهاق أو دوخة على طول', test_codes: ['CBC', 'VITD', 'TSH'] },
];

/** Packages with their tests resolved and the cheapest one-lab total. `tests` comes from listTests(). */
export async function listPackages(tests: Test[]): Promise<Package[]> {
  let rows: { id: string; name_ar: string; desc_ar: string; test_codes: string[] }[];
  if (isDemo) rows = demoPackages;
  else {
    const { data, error } = await supabase!.from('packages').select('id, name_ar, desc_ar, test_codes').eq('active', true).order('sort');
    fail(error);
    rows = data ?? [];
  }
  const byCode = new Map(tests.map((t) => [t.code, t]));
  return rows
    .map((r) => {
      const ts = r.test_codes.map((c) => byCode.get(c)).filter((t): t is Test => !!t);
      const labs = ts.length ? Object.keys(ts[0].by_lab ?? {}).filter((lab) => ts.every((t) => t.by_lab?.[lab] != null)) : [];
      const totals = labs.map((lab) => ({
        price: ts.reduce((a, t) => a + t.by_lab![lab], 0),
        list: ts.reduce((a, t) => a + (t.list_by_lab?.[lab] ?? t.by_lab![lab]), 0),
      }));
      const best = totals.reduce<(typeof totals)[number] | null>((a, x) => (!a || x.price < a.price ? x : a), null);
      return {
        id: r.id,
        name_ar: r.name_ar,
        desc_ar: r.desc_ar,
        test_ids: ts.map((t) => t.id),
        from_egp: best?.price ?? null,
        from_list_egp: best && best.list > best.price ? best.list : null,
      };
    })
    .filter((p) => p.test_ids.length >= 2);
}

export async function compareLabs(testIds: string[]): Promise<LabQuote[]> {
  if (isDemo) {
    return demoLabs
      .map((l): LabQuote | null => {
        const ps = demoPrices.filter((p) => p.lab === l.id && testIds.includes(p.test));
        if (ps.length !== testIds.length) return null;
        return {
          lab_id: l.id,
          name_ar: l.name_ar,
          address_ar: l.address_ar,
          hours_ar: l.hours_ar,
          home_visit: l.home_visit,
          total_egp: ps.reduce((a, p) => a + p.price, 0),
          list_total_egp: ps.reduce((a, p) => a + demoList(p.price), 0),
          result_hours: Math.max(...ps.map((p) => p.hours)),
          avg_stars: demoRatings[l.id]?.avg_stars ?? null,
          reviews: demoRatings[l.id]?.reviews ?? 0,
          kind: l.kind,
          phone: l.phone,
          lat: l.lat,
          lng: l.lng,
        };
      })
      .filter((x): x is LabQuote => x !== null)
      .sort((a, b) => a.total_egp - b.total_egp);
  }
  const [{ data, error }, { data: ratings }] = await Promise.all([
    supabase!.rpc('compare_labs', { p_test_ids: testIds, p_area: AREA }),
    supabase!.rpc('lab_ratings'),
  ]);
  fail(error);
  const byLab = new Map((ratings ?? []).map((r: any) => [r.lab_id, r]));
  return ((data ?? []) as LabQuote[]).map((q) => ({
    ...q,
    avg_stars: (byLab.get(q.lab_id) as any)?.avg_stars ?? null,
    reviews: (byLab.get(q.lab_id) as any)?.reviews ?? 0,
  }));
}

export async function getLabQuote(labId: string, testIds: string[]): Promise<{ lab: LabInfo; items: LabItem[] }> {
  if (isDemo) {
    const lab = demoLabs.find((l) => l.id === labId);
    if (!lab) throw new Error('المعمل ده مش موجود.');
    const items: LabItem[] = demoPrices
      .filter((p) => p.lab === labId && testIds.includes(p.test))
      .map((p) => {
        const t = demoTests.find((x) => x.id === p.test)!;
        return { test_id: t.id, name_ar: t.name_ar, price_egp: p.price, list_price_egp: demoList(p.price), result_hours: p.hours, prep_ar: t.prep_ar };
      });
    return { lab, items };
  }
  const [{ data: lab, error: e1 }, { data: rows, error: e2 }] = await Promise.all([
    supabase!.from('labs').select('id, name_ar, address_ar, hours_ar, home_visit, phone, lat, lng, kind').eq('id', labId).single(),
    supabase!
      .from('lab_prices')
      .select('test_id, price_egp, list_price_egp, result_hours, tests(name_ar, prep_ar)')
      .eq('lab_id', labId)
      .eq('active', true)
      .in('test_id', testIds),
  ]);
  fail(e1);
  fail(e2);
  const items: LabItem[] = (rows ?? []).map((r: any) => ({
    test_id: r.test_id,
    name_ar: r.tests.name_ar,
    price_egp: r.price_egp,
    list_price_egp: r.list_price_egp,
    result_hours: r.result_hours,
    prep_ar: r.tests.prep_ar,
  }));
  return { lab: lab as LabInfo, items };
}

const demoReviews: Review[] = [
  { stars: 5, comment: 'اتعاملوا معايا بذوق، والنتيجة وصلتني تاني يوم على الموبايل.', created_at: new Date(Date.now() - 14 * 86_400_000).toISOString(), first_name: 'منى (مثال)' },
  { stars: 4, comment: 'السعر زي ما شفته في التطبيق بالظبط، بس الانتظار كان طويل شوية.', created_at: new Date(Date.now() - 30 * 86_400_000).toISOString(), first_name: 'أحمد (مثال)' },
];

/** Public reviews (first name only) and how many gave each number of stars. */
export async function labReviews(labId: string): Promise<{ reviews: Review[]; breakdown: Record<number, number> }> {
  if (isDemo) {
    if (labId !== 'lab-a') return { reviews: [], breakdown: {} };
    return { reviews: demoReviews, breakdown: { 5: 18, 4: 4, 2: 1 } };
  }
  const [{ data: rows, error: e1 }, { data: counts, error: e2 }] = await Promise.all([
    supabase!.rpc('lab_reviews_public', { p_lab: labId }),
    supabase!.rpc('lab_rating_breakdown', { p_lab: labId }),
  ]);
  fail(e1);
  fail(e2);
  return {
    reviews: ((rows ?? []) as Review[]).filter((r) => r.comment?.trim()),
    breakdown: Object.fromEntries(((counts ?? []) as { stars: number; n: number }[]).map((c) => [c.stars, c.n])),
  };
}

/** The signed-in user's id. Lists filter on it so staff accounts never see a lab's or everyone's rows here. */
async function myId(): Promise<string> {
  const { data } = await supabase!.auth.getSession();
  return data.session?.user.id ?? '00000000-0000-0000-0000-000000000000';
}

export async function listMembers(): Promise<Member[]> {
  if (isDemo) return demoMembers;
  const { data, error } = await supabase!.from('family_members').select('id, full_name, relation, birth_date, sex').eq('owner_id', await myId()).order('created_at');
  fail(error);
  return (data ?? []) as Member[];
}

/** True while the account holder hasn't told us their name (the sign-up placeholder is 'أنا'). */
export const needsName = (m: Member | undefined) => !!m && m.relation === 'self' && (!m.full_name.trim() || m.full_name.trim() === 'أنا');

/** Saves the account holder's name on their own family-member row and profile, so labs know who is coming. */
export async function setMyName(memberId: string, fullName: string) {
  const name = fullName.trim();
  if (isDemo) {
    demoMembers = demoMembers.map((m) => (m.id === memberId ? { ...m, full_name: name } : m));
    return;
  }
  const { data: u } = await supabase!.auth.getUser();
  const { error } = await supabase!.from('family_members').update({ full_name: name }).eq('id', memberId);
  fail(error);
  const { error: e2 } = await supabase!.from('profiles').update({ full_name: name }).eq('id', u.user!.id);
  fail(e2);
}

export async function addMember(input: { full_name: string; relation: Relation; birth_date: string | null; sex: 'male' | 'female' | null }) {
  if (isDemo) {
    const m: Member = { id: `m-${Date.now()}`, ...input };
    demoMembers = [...demoMembers, m];
    return m;
  }
  const { data: u } = await supabase!.auth.getUser();
  const { data, error } = await supabase!
    .from('family_members')
    .insert({ ...input, owner_id: u.user?.id, consent_at: new Date().toISOString() })
    .select('id, full_name, relation, birth_date, sex')
    .single();
  fail(error);
  return data as Member;
}

/** Same rule as public.deposit_for: commission rounded up to 5 EGP, at least 10, never above the total. */
const depositFor = (total: number, pct = 12) => Math.min(total, Math.max(10, Math.ceil((total * pct) / 100 / 5) * 5));

/** What the customer pays online now (the rest is paid at the lab). */
export async function getDeposit(labId: string, total: number): Promise<number> {
  if (isDemo) return depositFor(total);
  const { data, error } = await supabase!.rpc('booking_deposit', { p_lab: labId, p_total: total });
  fail(error);
  return Number(data ?? depositFor(total));
}

/** The customer says they transferred the deposit; the admin checks those first. */
export async function claimPayment(id: string) {
  if (isDemo) {
    demoBookings = demoBookings.map((b) => (b.id === id ? { ...b, payment_claimed_at: new Date().toISOString() } : b));
    return;
  }
  const { error } = await supabase!.rpc('claim_payment', { p_booking: id });
  fail(error);
}

export async function createBooking(labId: string, memberId: string, testIds: string[], _method: PaymentMethod, visit: VisitChoice): Promise<Booking> {
  if (isDemo) {
    const { lab, items } = await getLabQuote(labId, testIds);
    const member = demoMembers.find((m) => m.id === memberId)!;
    const b: Booking = {
      id: `b-${demoSeq}`,
      code: `LB-${demoSeq++}`,
      // Starts unpaid like the real flow; the voucher screen has a demo button to "receive" the money.
      status: 'pending_payment',
      total_egp: items.reduce((a, i) => a + i.price_egp, 0),
      deposit_egp: depositFor(items.reduce((a, i) => a + i.price_egp, 0)),
      payment_claimed_at: null,
      created_at: new Date().toISOString(),
      hold_until: new Date(Date.now() + 24 * 3_600_000).toISOString(),
      ...visit,
      my_stars: null,
      lab: { id: lab.id, name_ar: lab.name_ar, address_ar: lab.address_ar },
      member: { id: member.id, full_name: member.full_name },
      items: items.map(({ name_ar, price_egp, result_hours, prep_ar }) => ({ name_ar, price_egp, result_hours, prep_ar })),
    };
    demoBookings = [b, ...demoBookings];
    return b;
  }
  const { data, error } = await supabase!.rpc('create_booking', {
    p_lab: labId,
    p_member: memberId,
    p_test_ids: testIds,
    p_visit_at: visit.visit_at,
    p_home_visit: visit.home_visit,
    p_home_address: visit.home_address,
  });
  fail(error);
  return getBooking((data as { id: string }).id);
}

const BOOKING_SELECT =
  'id, code, status, total_egp, deposit_egp, payment_claimed_at, created_at, hold_until, visit_at, home_visit, home_address, review:lab_reviews(stars), lab:labs(id, name_ar, address_ar), member:family_members(id, full_name), items:booking_items(price_egp, result_hours, test:tests(name_ar, prep_ar))';

function mapBooking({ review, ...r }: any): Booking {
  return {
    ...r,
    my_stars: (Array.isArray(review) ? review[0] : review)?.stars ?? null,
    items: (r.items ?? []).map((i: any) => ({ name_ar: i.test.name_ar, prep_ar: i.test.prep_ar, price_egp: i.price_egp, result_hours: i.result_hours })),
  };
}

export async function getBooking(id: string): Promise<Booking> {
  if (isDemo) {
    const b = demoBookings.find((x) => x.id === id);
    if (!b) throw new Error('الحجز ده مش موجود.');
    return b;
  }
  const { data, error } = await supabase!.from('bookings').select(BOOKING_SELECT).eq('id', id).single();
  fail(error);
  return mapBooking(data);
}

export async function listBookings(): Promise<Booking[]> {
  if (isDemo) return demoBookings;
  const { data, error } = await supabase!.from('bookings').select(BOOKING_SELECT).eq('customer_id', await myId()).order('created_at', { ascending: false });
  fail(error);
  return (data ?? []).map(mapBooking);
}

/** Rate a visit (1–5 stars) after it happened. */
export async function rateBooking(id: string, stars: number, comment?: string) {
  if (isDemo) {
    demoBookings = demoBookings.map((b) => (b.id === id ? { ...b, my_stars: stars } : b));
    return;
  }
  const { error } = await supabase!.rpc('rate_booking', { p_booking: id, p_stars: stars, p_comment: comment ?? null });
  fail(error);
}

/** Demo only: pretend the visit happened and the result is ready. */
export async function demoCompleteVisit(id: string) {
  demoBookings = demoBookings.map((b) => (b.id === id && b.status === 'paid' ? { ...b, status: 'completed' } : b));
}

/** Demo only: pretend the transfer arrived, so the QR voucher can be previewed. */
export async function demoConfirmPayment(id: string) {
  demoBookings = demoBookings.map((b) => (b.id === id && b.status === 'pending_payment' ? { ...b, status: 'paid' } : b));
}

export async function cancelBooking(id: string) {
  if (isDemo) {
    demoBookings = demoBookings.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b));
    return;
  }
  const { error } = await supabase!.rpc('cancel_booking', { p_booking: id });
  fail(error);
}

/** Ask us to delete the account. An admin finishes it within 30 days. */
export async function requestAccountDeletion() {
  if (isDemo) return;
  const { error } = await supabase!.rpc('request_account_deletion');
  fail(error);
}

// ───────────────────────── results & notifications ─────────────────────────
let demoResults: ResultItem[] = [
  { id: 'r-demo', created_at: new Date(Date.now() - 5 * 86_400_000).toISOString(), member_id: 'm-self', file_path: null, code: 'LB-0999', lab_name: 'معمل (أ) – مثال', tests: ['فيتامين د'] },
];
let demoNotifications: AppNotification[] = [
  { id: 'n-demo', kind: 'result_ready', title_ar: 'نتيجة أنا جاهزة', body_ar: 'افتح ملف العيلة عشان تشوفها أو تبعتها للدكتور.', booking_id: null, read_at: null, created_at: new Date().toISOString() },
];

export async function listResults(): Promise<ResultItem[]> {
  if (isDemo) return demoResults;
  const { data, error } = await supabase!
    .from('results')
    .select('id, created_at, member_id, file_path, booking:bookings!inner(code, customer_id, lab:labs(name_ar), items:booking_items(test:tests(name_ar)))')
    .eq('booking.customer_id', await myId())
    .order('created_at', { ascending: false });
  fail(error);
  return (data ?? []).map((r: any) => ({
    id: r.id,
    created_at: r.created_at,
    member_id: r.member_id,
    file_path: r.file_path,
    code: r.booking?.code ?? '',
    lab_name: r.booking?.lab?.name_ar ?? '',
    tests: (r.booking?.items ?? []).map((i: any) => i.test.name_ar),
  }));
}

/** Short-lived link to the result file (the bucket is private). */
export async function resultUrl(filePath: string | null): Promise<string> {
  if (isDemo || !filePath) throw new Error('ده مثال توضيحي، مفيش ملف حقيقي.');
  const { data, error } = await supabase!.storage.from('results').createSignedUrl(filePath, 60 * 10);
  fail(error);
  return data!.signedUrl;
}

export async function listNotifications(): Promise<AppNotification[]> {
  if (isDemo) return demoNotifications;
  const { data, error } = await supabase!.from('notifications').select('*').order('created_at', { ascending: false }).limit(30);
  fail(error);
  return (data ?? []) as AppNotification[];
}

export async function markNotificationsRead() {
  if (isDemo) {
    demoNotifications = demoNotifications.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }));
    return;
  }
  const { error } = await supabase!.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
  fail(error);
}

// ───────────────────────── prescriptions ─────────────────────────
let demoPrescriptions: Prescription[] = [
  {
    id: 'rx-demo',
    created_at: new Date(Date.now() - 5 * 86_400_000).toISOString(),
    note: 'التحاليل دي لماما',
    status: 'replied',
    reply_ar: 'دي التحاليل اللي في الروشتة. السكر التراكمي مش محتاج صيام.',
    test_ids: ['t-cbc', 't-a1c', 't-tsh'],
    replied_at: new Date(Date.now() - 5 * 86_400_000 + 3_600_000).toISOString(),
  },
];

export async function listPrescriptions(): Promise<Prescription[]> {
  if (isDemo) return demoPrescriptions;
  const { data, error } = await supabase!
    .from('prescriptions')
    .select('id, created_at, note, status, reply_ar, test_ids, replied_at')
    .eq('owner_id', await myId())
    .order('created_at', { ascending: false });
  fail(error);
  return (data ?? []) as Prescription[];
}

/** Uploads the photo to the private bucket (in the customer's own folder), then files the request. */
export async function sendPrescription(photo: { uri: string; mimeType?: string | null }, note: string): Promise<Prescription> {
  const clean = note.trim().slice(0, 300) || null;
  if (isDemo) {
    const rx: Prescription = { id: `rx-${Date.now()}`, created_at: new Date().toISOString(), note: clean, status: 'new', reply_ar: null, test_ids: [], replied_at: null };
    demoPrescriptions = [rx, ...demoPrescriptions];
    return rx;
  }
  const uid = await myId();
  const type = photo.mimeType ?? 'image/jpeg';
  const ext = type.includes('png') ? 'png' : type.includes('heic') ? 'heic' : type.includes('webp') ? 'webp' : 'jpg';
  const path = `${uid}/${Date.now()}.${ext}`;
  const body = await (await fetch(photo.uri)).arrayBuffer();
  const { error: upErr } = await supabase!.storage.from('prescriptions').upload(path, body, { contentType: type });
  fail(upErr);
  const { data, error } = await supabase!
    .from('prescriptions')
    .insert({ owner_id: uid, file_path: path, note: clean })
    .select('id, created_at, note, status, reply_ar, test_ids, replied_at')
    .single();
  fail(error);
  return data as Prescription;
}

// ───────────────────────── periodic check-ups («متابعة العيلة») ─────────────────────────
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return isoDay(new Date(target.getFullYear(), target.getMonth(), Math.min(d, last)));
}
const daysAgo = (n: number) => isoDay(new Date(Date.now() - n * 86_400_000));

let demoCheckups: Omit<Checkup, 'next_due_on'>[] = [
  { id: 'c-1', member_id: 'm-self', member_name: 'أنا', is_self: true, test_id: 't-a1c', test_name: 'سكر تراكمي', every_months: 3, last_done_on: daysAgo(80) },
  { id: 'c-2', member_id: 'm-self', member_name: 'أنا', is_self: true, test_id: 't-vitd', test_name: 'فيتامين د', every_months: 12, last_done_on: daysAgo(390) },
];

export async function listCheckups(): Promise<Checkup[]> {
  if (isDemo) {
    return demoCheckups
      .filter((c) => demoMembers.some((m) => m.id === c.member_id))
      .map((c) => ({ ...c, next_due_on: addMonths(c.last_done_on, c.every_months) }))
      .sort((a, b) => a.next_due_on.localeCompare(b.next_due_on));
  }
  const { data, error } = await supabase!
    .from('checkup_reminders')
    .select('id, member_id, test_id, every_months, last_done_on, next_due_on, member:family_members(full_name, relation), test:tests(name_ar)')
    .eq('owner_id', await myId())
    .order('next_due_on');
  fail(error);
  return (data ?? []).map((r: any) => ({
    id: r.id,
    member_id: r.member_id,
    member_name: r.member?.full_name ?? '',
    is_self: r.member?.relation === 'self',
    test_id: r.test_id,
    test_name: r.test?.name_ar ?? '',
    every_months: r.every_months,
    last_done_on: r.last_done_on,
    next_due_on: r.next_due_on,
  }));
}

export async function saveCheckup(input: { member_id: string; test_id: string; every_months: number; last_done_on: string }) {
  if (input.last_done_on > isoDay(new Date())) throw new Error(friendlyError('future_date'));
  if (isDemo) {
    const member = demoMembers.find((m) => m.id === input.member_id);
    const test = demoTests.find((t) => t.id === input.test_id);
    const rest = demoCheckups.filter((c) => !(c.member_id === input.member_id && c.test_id === input.test_id));
    demoCheckups = [
      ...rest,
      { id: `c-${Date.now()}`, ...input, member_name: member?.full_name ?? '', is_self: member?.relation === 'self', test_name: test?.name_ar ?? '' },
    ];
    return;
  }
  const { error } = await supabase!.from('checkup_reminders').upsert({ ...input, owner_id: await myId() }, { onConflict: 'member_id,test_id' });
  fail(error);
}

export async function deleteCheckup(id: string) {
  if (isDemo) {
    demoCheckups = demoCheckups.filter((c) => c.id !== id);
    return;
  }
  const { error } = await supabase!.from('checkup_reminders').delete().eq('id', id);
  fail(error);
}
