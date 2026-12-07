// Data layer for the lab dashboard. Real mode uses Supabase (RLS limits staff to their own lab);
// demo mode runs on in-memory sample data so the dashboard can be previewed without keys.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const isDemo = !url || !key;
// Own storage key: the app and both dashboards share one web origin, so each keeps its own sign-in.
export const supabase = isDemo ? null : createClient(url!, key!, { auth: { storageKey: 'fahsa-lab-auth' } });

export type Status = 'pending_payment' | 'paid' | 'checked_in' | 'completed' | 'cancelled' | 'refunded';
export const STATUS_AR: Record<Status, string> = {
  pending_payment: 'مستني الدفع',
  paid: 'مؤكد · لسه ماجاش',
  checked_in: 'وصل · مستني النتيجة',
  completed: 'النتيجة اترفعت',
  cancelled: 'اتلغى',
  refunded: 'الفلوس رجعت',
};

export type Lab = { id: string; name_ar: string };
export type Voucher = { booking_id: string; code: string; status: Status; total_egp: number; member_name: string; birth_date: string | null; tests: string[]; paid_at: string | null; deposit_egp?: number | null };
export type LabBooking = { id: string; code: string; status: Status; total_egp: number; created_at?: string; paid_at: string | null; checked_in_at: string | null; completed_at: string | null; member_name: string; tests: string[]; visit_at: string | null; home_visit: boolean; home_address: string | null; contact_phone?: string | null; deposit_egp?: number | null };
/** list_price_egp: the lab's usual walk-in price (optional), shown struck through next to ours in the app. */
export type PriceRow = { test_id: string; name_ar: string; code: string; kind: 'lab' | 'radiology'; price_egp: number; list_price_egp: number | null; result_hours: number; active: boolean };
export const LIST_PRICE_TOO_LOW = 'السعر العادي لازم يكون أكبر من أو يساوي سعر لابي.';

function friendly(msg: string): string {
  if (msg.includes('voucher_not_found')) return 'الكود ده مش موجود. اتأكد منه وجرّب تاني.';
  if (msg.includes('wrong_lab')) return 'القسيمة دي لمعمل تاني.';
  if (msg.includes('voucher_not_valid')) return 'القسيمة دي اتستخدمت قبل كده، أو لسه متدفعتش.';
  if (msg.includes('not_checked_in')) return 'لازم تأكد وصول المريض الأول.';
  if (msg.includes('no_result_uploaded')) return 'ارفع ملف النتيجة الأول.';
  if (msg.includes('list_price_egp')) return LIST_PRICE_TOO_LOW;
  if (msg.includes('Invalid login')) return 'الإيميل أو كلمة السر غلط.';
  return 'حصلت مشكلة. جرّب تاني بعد شوية.';
}
function fail(e: { message: string } | null) {
  if (e) throw new Error(friendly(e.message));
}

// ───────── demo store ─────────
const now = Date.now();
const iso = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();
/** n hours from now, on the hour. */
const fut = (h: number) => { const d = new Date(Date.now() + h * 3_600_000); d.setMinutes(0, 0, 0); return d.toISOString(); };
let demo: LabBooking[] = [
  { id: 'd1', code: 'LB-1001', status: 'paid', total_egp: 620, deposit_egp: 75, paid_at: iso(40), checked_in_at: null, completed_at: null, member_name: 'أحمد محمود', tests: ['صورة دم كاملة', 'فيتامين د'], visit_at: fut(20), home_visit: true, home_address: '١٢ شارع فوزي معاذ، سموحة – الدور ٣' },
  { id: 'd2', code: 'LB-1002', status: 'paid', total_egp: 240, deposit_egp: 30, paid_at: iso(90), checked_in_at: null, completed_at: null, member_name: 'منى علي', tests: ['سكر تراكمي'], visit_at: fut(26), home_visit: false, home_address: null },
  { id: 'd3', code: 'LB-1003', status: 'checked_in', total_egp: 210, deposit_egp: 30, paid_at: iso(300), checked_in_at: iso(120), completed_at: null, member_name: 'يوسف أحمد', tests: ['غدة درقية TSH'], visit_at: null, home_visit: false, home_address: null },
  { id: 'd4', code: 'LB-1004', status: 'completed', total_egp: 450, deposit_egp: 55, paid_at: iso(2000), checked_in_at: iso(1900), completed_at: iso(600), member_name: 'سامية حسن', tests: ['فيتامين د'], visit_at: null, home_visit: false, home_address: null },
  { id: 'd5', code: 'LB-1005', status: 'pending_payment', total_egp: 180, deposit_egp: 25, created_at: iso(15), paid_at: null, checked_in_at: null, completed_at: null, member_name: 'كريم سعيد', tests: ['سكر صايم'], visit_at: null, home_visit: false, home_address: null },
];
let demoPrices: PriceRow[] = [
  { test_id: 't1', name_ar: 'صورة دم كاملة', code: 'CBC', kind: 'lab', price_egp: 170, list_price_egp: 230, result_hours: 6, active: true },
  { test_id: 't2', name_ar: 'فيتامين د', code: 'VITD', kind: 'lab', price_egp: 450, list_price_egp: 600, result_hours: 24, active: true },
  { test_id: 't3', name_ar: 'سكر تراكمي', code: 'HBA1C', kind: 'lab', price_egp: 240, list_price_egp: null, result_hours: 12, active: true },
  { test_id: 't4', name_ar: 'غدة درقية TSH', code: 'TSH', kind: 'lab', price_egp: 210, list_price_egp: null, result_hours: 24, active: true },
];
let demoSignedIn = false;

// ───────── auth ─────────
export async function currentSession(): Promise<boolean> {
  if (isDemo) return demoSignedIn;
  const { data } = await supabase!.auth.getSession();
  return !!data.session;
}
export async function signIn(email: string, password: string) {
  if (isDemo) {
    demoSignedIn = true;
    return;
  }
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  fail(error);
}
export async function signOut() {
  if (isDemo) demoSignedIn = false;
  else await supabase!.auth.signOut();
}

export async function getMyLab(): Promise<Lab | null> {
  if (isDemo) return { id: 'lab-a', name_ar: 'معمل (أ) – مثال' };
  const { data: u } = await supabase!.auth.getUser();
  const { data, error } = await supabase!.from('lab_staff').select('lab_id, labs(name_ar)').eq('user_id', u.user!.id).limit(1).maybeSingle();
  fail(error);
  if (!data) return null;
  return { id: data.lab_id, name_ar: (data as any).labs.name_ar };
}

// ───────── reception ─────────
export async function findVoucher(code: string): Promise<Voucher> {
  const c = code.trim().toUpperCase();
  if (isDemo) {
    const b = demo.find((x) => x.code === c);
    if (!b) throw new Error(friendly('voucher_not_found'));
    return { booking_id: b.id, code: b.code, status: b.status, total_egp: b.total_egp, member_name: b.member_name, birth_date: null, tests: b.tests, paid_at: b.paid_at, deposit_egp: b.deposit_egp };
  }
  const { data, error } = await supabase!.rpc('lab_find_voucher', { p_code: c });
  fail(error);
  if (!data?.length) throw new Error(friendly('voucher_not_found'));
  return data[0] as Voucher;
}

export async function checkIn(code: string) {
  if (isDemo) {
    const b = demo.find((x) => x.code === code.trim().toUpperCase());
    if (!b || b.status !== 'paid') throw new Error(friendly('voucher_not_valid'));
    demo = demo.map((x) => (x.id === b.id ? { ...x, status: 'checked_in', checked_in_at: new Date().toISOString() } : x));
    return;
  }
  const { error } = await supabase!.rpc('check_in_voucher', { p_code: code });
  fail(error);
}

// ───────── bookings & results ─────────
export async function listBookings(labId: string): Promise<LabBooking[]> {
  if (isDemo) return demo;
  const { data, error } = await supabase!
    .from('bookings')
    .select('id, code, status, total_egp, deposit_egp, created_at, paid_at, checked_in_at, completed_at, visit_at, home_visit, home_address, contact_phone, member:family_members(full_name), items:booking_items(test:tests(name_ar))')
    .eq('lab_id', labId)
    .order('created_at', { ascending: false })
    .limit(200);
  fail(error);
  return (data ?? []).map((r: any) => ({
    ...r,
    member_name: r.member?.full_name ?? '—',
    tests: (r.items ?? []).map((i: any) => i.test.name_ar),
  }));
}

export const MAX_RESULT_MB = 15;

export async function uploadResult(labId: string, bookingId: string, file: File) {
  if (file.size > MAX_RESULT_MB * 1024 * 1024) throw new Error(`الملف أكبر من ${MAX_RESULT_MB} ميجا.`);
  if (!/^(application\/pdf|image\/(jpeg|png))$/.test(file.type)) throw new Error('ارفع PDF أو صورة (JPG / PNG) بس.');
  if (isDemo) {
    const b = demo.find((x) => x.id === bookingId);
    if (!b || b.status !== 'checked_in') throw new Error(friendly('not_checked_in'));
    demo = demo.map((x) => (x.id === bookingId ? { ...x, status: 'completed', completed_at: new Date().toISOString() } : x));
    return;
  }
  const ext = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg';
  const path = `${labId}/${bookingId}/${Date.now()}.${ext}`;
  const up = await supabase!.storage.from('results').upload(path, file, { contentType: file.type, upsert: false });
  fail(up.error);
  const { data: b, error: e1 } = await supabase!.from('bookings').select('member_id').eq('id', bookingId).single();
  fail(e1);
  const { data: u } = await supabase!.auth.getUser();
  const { error: e2 } = await supabase!.from('results').insert({ booking_id: bookingId, member_id: b!.member_id, file_path: path, uploaded_by: u.user?.id });
  fail(e2);
  const { error: e3 } = await supabase!.rpc('complete_booking', { p_booking: bookingId });
  fail(e3);
}

// ───────── prices ─────────
export async function listPrices(labId: string): Promise<PriceRow[]> {
  if (isDemo) return demoPrices;
  const { data, error } = await supabase!
    .from('lab_prices')
    .select('test_id, price_egp, list_price_egp, result_hours, active, test:tests(name_ar, code, kind)')
    .eq('lab_id', labId);
  fail(error);
  return (data ?? [])
    .map((r: any) => ({ test_id: r.test_id, price_egp: r.price_egp, list_price_egp: r.list_price_egp ?? null, result_hours: r.result_hours, active: r.active, name_ar: r.test.name_ar, code: r.test.code, kind: r.test.kind }))
    .sort((a, b) => a.name_ar.localeCompare(b.name_ar, 'ar'));
}

export async function updatePrice(labId: string, row: Pick<PriceRow, 'test_id' | 'price_egp' | 'list_price_egp' | 'result_hours' | 'active'>) {
  if (!Number.isInteger(row.price_egp) || row.price_egp <= 0) throw new Error('السعر لازم يكون رقم صحيح أكبر من صفر.');
  if (row.list_price_egp !== null && !Number.isInteger(row.list_price_egp)) throw new Error('السعر العادي لازم يكون رقم صحيح، أو سيبه فاضي.');
  if (row.list_price_egp !== null && row.list_price_egp < row.price_egp) throw new Error(LIST_PRICE_TOO_LOW);
  if (!Number.isInteger(row.result_hours) || row.result_hours <= 0) throw new Error('وقت النتيجة لازم يكون عدد ساعات صحيح.');
  if (isDemo) {
    demoPrices = demoPrices.map((p) => (p.test_id === row.test_id ? { ...p, ...row } : p));
    return;
  }
  const { error } = await supabase!
    .from('lab_prices')
    .update({ price_egp: row.price_egp, list_price_egp: row.list_price_egp, result_hours: row.result_hours, active: row.active, updated_at: new Date().toISOString() })
    .eq('lab_id', labId)
    .eq('test_id', row.test_id);
  fail(error);
}
