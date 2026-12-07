// Data layer for the admin dashboard. Every write goes through admin-only RPCs or admin RLS policies.
// Demo mode runs on in-memory sample data so the dashboard can be previewed without keys.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const isDemo = !url || !key;
// Own storage key: the app and both dashboards share one web origin, so each keeps its own sign-in.
export const supabase = isDemo ? null : createClient(url!, key!, { auth: { storageKey: 'fahsa-admin-auth' } });

export type Status = 'pending_payment' | 'paid' | 'checked_in' | 'completed' | 'cancelled' | 'refunded';
export type Method = 'instapay' | 'wallet' | 'card';
export const METHOD_AR: Record<Method, string> = { instapay: 'InstaPay', wallet: 'محفظة موبايل', card: 'كارت' };

export type AdminBooking = {
  id: string; code: string; status: Status; total_egp: number; deposit_egp?: number | null; payment_claimed_at?: string | null; created_at: string; hold_until: string; paid_at: string | null;
  lab_name: string; member_name: string; phone: string | null;
};
export type Lab = { id: string; name_ar: string; kind: 'lab' | 'radiology' | 'both'; area_id: string; address_ar: string | null; phone: string | null; hours_ar: string | null; home_visit: boolean; commission_pct: number; active: boolean };
export type Area = { id: string; name_ar: string; active: boolean };
export type Staff = { user_id: string; email: string; lab_id: string; lab_name: string };
export type SettlementRow = { lab_id: string; lab_name: string; bookings: number; gross_egp: number; commission_egp: number; payable_egp: number; paid_out_egp: number };
export type Overview = { pending: number; paidNotVisited: number; today: number; monthGross: number; monthCommission: number };

function friendly(msg: string): string {
  if (msg.includes('admin_only')) return 'الحساب ده مش أدمن.';
  if (msg.includes('not_pending')) return 'الحجز ده اتأكد قبل كده أو اتلغى.';
  if (msg.includes('not_refundable')) return 'الحجز ده مش ملغي بعد الدفع.';
  if (msg.includes('user_not_found')) return 'مفيش حساب بالإيميل ده. اعمله الأول من Supabase Auth.';
  if (msg.includes('lab_not_found')) return 'المعمل مش موجود.';
  if (msg.includes('reference_required')) return 'اكتب رقم التحويل البنكي.';
  if (msg.includes('reply_required')) return 'اختار تحاليل أو اكتب رد.';
  if (msg.includes('Invalid login')) return 'الإيميل أو كلمة السر غلط.';
  return 'حصلت مشكلة. جرّب تاني بعد شوية.';
}
function fail(e: { message: string } | null) {
  if (e) throw new Error(friendly(e.message));
}

// ───────── demo store ─────────
const t = (minsAgo: number) => new Date(Date.now() - minsAgo * 60_000).toISOString();
let dAreas: Area[] = [{ id: 'smouha', name_ar: 'سموحة وسيدي جابر', active: true }, { id: 'nasr_city', name_ar: 'مدينة نصر', active: false }, { id: 'faisal', name_ar: 'فيصل والهرم', active: false }];
let dLabs: Lab[] = [
  { id: 'lab-a', name_ar: 'معمل (أ) – مثال', kind: 'lab', area_id: 'smouha', address_ar: '[العنوان]', phone: null, hours_ar: '٨ ص – ١٠ م', home_visit: true, commission_pct: 12, active: true },
  { id: 'lab-b', name_ar: 'معمل (ب) – مثال', kind: 'lab', area_id: 'smouha', address_ar: '[العنوان]', phone: null, hours_ar: '٩ ص – ٩ م', home_visit: false, commission_pct: 10, active: true },
  { id: 'lab-c', name_ar: 'مركز (ج) – مثال', kind: 'both', area_id: 'smouha', address_ar: '[العنوان]', phone: null, hours_ar: '٢٤ ساعة', home_visit: false, commission_pct: 10, active: false },
];
let dBookings: AdminBooking[] = [
  { id: 'b1', code: 'LB-1007', status: 'pending_payment', total_egp: 620, deposit_egp: 75, payment_claimed_at: t(2), created_at: t(6), hold_until: t(-9), paid_at: null, lab_name: 'معمل (أ) – مثال', member_name: 'أحمد محمود', phone: '+201012345678' },
  { id: 'b2', code: 'LB-1006', status: 'pending_payment', total_egp: 240, deposit_egp: 30, created_at: t(35), hold_until: t(20), paid_at: null, lab_name: 'معمل (ب) – مثال', member_name: 'منى علي', phone: '+201112223344' },
  { id: 'b3', code: 'LB-1005', status: 'cancelled', total_egp: 185, deposit_egp: 25, created_at: t(600), hold_until: t(585), paid_at: t(590), lab_name: 'معمل (ب) – مثال', member_name: 'سامي فؤاد', phone: '+201223334455' },
  { id: 'b4', code: 'LB-1004', status: 'completed', total_egp: 450, deposit_egp: 55, created_at: t(3000), hold_until: t(2985), paid_at: t(2990), lab_name: 'معمل (أ) – مثال', member_name: 'سامية حسن', phone: '+201001112223' },
  { id: 'b5', code: 'LB-1003', status: 'checked_in', total_egp: 210, deposit_egp: 30, created_at: t(400), hold_until: t(385), paid_at: t(390), lab_name: 'معمل (أ) – مثال', member_name: 'يوسف أحمد', phone: '+201001112223' },
  { id: 'b6', code: 'LB-1002', status: 'paid', total_egp: 220, deposit_egp: 30, created_at: t(200), hold_until: t(185), paid_at: t(190), lab_name: 'معمل (ب) – مثال', member_name: 'هالة سعيد', phone: '+201556667788' },
];
let dStaff: Staff[] = [{ user_id: 'u1', email: 'reception@lab-a.example', lab_id: 'lab-a', lab_name: 'معمل (أ) – مثال' }];
let demoIn = false;
let demoPaidOut = 0;

// ───────── auth ─────────
export async function currentSession() {
  if (isDemo) return demoIn;
  return !!(await supabase!.auth.getSession()).data.session;
}
export async function signIn(email: string, password: string) {
  if (isDemo) { demoIn = true; return; }
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  fail(error);
}
export async function signOut() {
  if (isDemo) demoIn = false;
  else await supabase!.auth.signOut();
}
export async function amIAdmin(): Promise<boolean> {
  if (isDemo) return true;
  const { data: u } = await supabase!.auth.getUser();
  const { data } = await supabase!.from('profiles').select('role').eq('id', u.user!.id).single();
  return data?.role === 'admin';
}

// ───────── bookings / payments ─────────
const SELECT = 'id, code, status, total_egp, deposit_egp, payment_claimed_at, created_at, hold_until, paid_at, lab:labs(name_ar), member:family_members(full_name), customer:profiles(phone)';
const mapB = (r: any): AdminBooking => ({ ...r, lab_name: r.lab?.name_ar ?? '—', member_name: r.member?.full_name ?? '—', phone: r.customer?.phone ?? null });

export async function listPending(): Promise<AdminBooking[]> {
  if (isDemo) return dBookings.filter((b) => b.status === 'pending_payment');
  const { data, error } = await supabase!.from('bookings').select(SELECT).eq('status', 'pending_payment').order('created_at', { ascending: false });
  fail(error);
  // Customers who tapped «حوّلت» first.
  return (data ?? []).map(mapB).sort((x, y) => Number(!!y.payment_claimed_at) - Number(!!x.payment_claimed_at));
}
export async function listToRefund(): Promise<AdminBooking[]> {
  if (isDemo) return dBookings.filter((b) => b.status === 'cancelled' && b.paid_at);
  const { data, error } = await supabase!.from('bookings').select(SELECT).eq('status', 'cancelled').not('paid_at', 'is', null).order('created_at', { ascending: false });
  fail(error);
  return (data ?? []).map(mapB);
}
export async function confirmPayment(id: string, method: Method, ref: string) {
  if (!ref.trim()) throw new Error('اكتب رقم العملية من التحويل.');
  if (isDemo) { dBookings = dBookings.map((b) => (b.id === id ? { ...b, status: 'paid', paid_at: new Date().toISOString() } : b)); return; }
  const { error } = await supabase!.rpc('confirm_payment', { p_booking: id, p_method: method, p_ref: ref.trim() });
  fail(error);
}
export async function markRefunded(id: string, ref: string) {
  if (!ref.trim()) throw new Error('اكتب رقم عملية الاسترداد.');
  if (isDemo) { dBookings = dBookings.map((b) => (b.id === id ? { ...b, status: 'refunded' } : b)); return; }
  const { error } = await supabase!.rpc('admin_mark_refunded', { p_booking: id, p_ref: ref.trim() });
  fail(error);
}

export async function overview(): Promise<Overview> {
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  if (isDemo) {
    const done = dBookings.filter((b) => b.status === 'checked_in' || b.status === 'completed');
    return {
      pending: dBookings.filter((b) => b.status === 'pending_payment').length,
      paidNotVisited: dBookings.filter((b) => b.status === 'paid').length,
      today: dBookings.filter((b) => new Date(b.created_at) >= dayStart).length,
      monthGross: done.reduce((a, b) => a + b.total_egp, 0),
      monthCommission: Math.round(done.reduce((a, b) => a + b.total_egp * 0.12, 0)),
    };
  }
  const cairo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
  const [p, v, d, s] = await Promise.all([
    supabase!.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'pending_payment'),
    supabase!.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'paid'),
    supabase!.from('bookings').select('id', { count: 'exact', head: true }).gte('created_at', dayStart.toISOString()),
    supabase!.rpc('admin_settlement', { p_from: `${cairo.slice(0, 8)}01`, p_to: cairo }),
  ]);
  fail(p.error); fail(v.error); fail(d.error); fail(s.error);
  const rows = (s.data ?? []) as SettlementRow[];
  return {
    pending: p.count ?? 0, paidNotVisited: v.count ?? 0, today: d.count ?? 0,
    monthGross: rows.reduce((a, r) => a + Number(r.gross_egp), 0),
    monthCommission: rows.reduce((a, r) => a + Number(r.commission_egp), 0),
  };
}

// ───────── labs ─────────
export async function listAreas(): Promise<Area[]> {
  if (isDemo) return dAreas;
  const { data, error } = await supabase!.from('areas').select('*').order('name_ar');
  fail(error);
  return data as Area[];
}
export async function setAreaActive(id: string, active: boolean) {
  if (isDemo) { dAreas = dAreas.map((a) => (a.id === id ? { ...a, active } : a)); return; }
  const { error } = await supabase!.from('areas').update({ active }).eq('id', id);
  fail(error);
}
export async function listLabs(): Promise<Lab[]> {
  if (isDemo) return dLabs;
  const { data, error } = await supabase!.from('labs').select('id, name_ar, kind, area_id, address_ar, phone, hours_ar, home_visit, commission_pct, active').order('name_ar');
  fail(error);
  return (data ?? []).map((l: any) => ({ ...l, commission_pct: Number(l.commission_pct) }));
}
export type LabInput = Omit<Lab, 'id'>;
export function validateLab(l: LabInput): string | null {
  if (l.name_ar.trim().length < 2) return 'اكتب اسم المعمل.';
  if (!(l.commission_pct >= 0 && l.commission_pct <= 50)) return 'العمولة لازم تكون بين ٠ و ٥٠٪.';
  return null;
}
export async function saveLab(id: string | null, l: LabInput) {
  const v = validateLab(l);
  if (v) throw new Error(v);
  if (isDemo) {
    dLabs = id ? dLabs.map((x) => (x.id === id ? { ...x, ...l } : x)) : [...dLabs, { ...l, id: `lab-${Date.now()}` }];
    return;
  }
  const q = id ? supabase!.from('labs').update(l).eq('id', id) : supabase!.from('labs').insert(l);
  const { error } = await q;
  fail(error);
}

// ───────── staff ─────────
export async function listStaff(): Promise<Staff[]> {
  if (isDemo) return dStaff;
  const { data, error } = await supabase!.rpc('admin_list_staff');
  fail(error);
  return data as Staff[];
}
export async function linkStaff(email: string, labId: string) {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error('اكتب إيميل صحيح.');
  if (isDemo) {
    const lab = dLabs.find((l) => l.id === labId)!;
    dStaff = [...dStaff, { user_id: `u-${Date.now()}`, email: email.trim().toLowerCase(), lab_id: labId, lab_name: lab.name_ar }];
    return;
  }
  const { error } = await supabase!.rpc('admin_link_staff', { p_email: email.trim(), p_lab: labId });
  fail(error);
}
export async function unlinkStaff(userId: string, labId: string) {
  if (isDemo) { dStaff = dStaff.filter((s) => !(s.user_id === userId && s.lab_id === labId)); return; }
  const { error } = await supabase!.rpc('admin_unlink_staff', { p_user: userId, p_lab: labId });
  fail(error);
}

// ───────── settlements ─────────
export async function settlement(from: string, to: string): Promise<SettlementRow[]> {
  if (isDemo) {
    return [
      { lab_id: 'lab-a', lab_name: 'معمل (أ) – مثال', bookings: 2, gross_egp: 660, commission_egp: 79, payable_egp: 581, paid_out_egp: demoPaidOut },
    ];
  }
  const { data, error } = await supabase!.rpc('admin_settlement', { p_from: from, p_to: to });
  fail(error);
  return ((data ?? []) as any[]).map((r) => ({ ...r, bookings: Number(r.bookings), gross_egp: Number(r.gross_egp), commission_egp: Number(r.commission_egp), payable_egp: Number(r.payable_egp), paid_out_egp: Number(r.paid_out_egp) }));
}

export async function recordPayout(labId: string, from: string, to: string, amount: number, ref: string) {
  if (!ref.trim()) throw new Error('اكتب رقم التحويل البنكي.');
  if (!(amount > 0)) throw new Error('المبلغ لازم يكون أكبر من صفر.');
  if (isDemo) { demoPaidOut += amount; return; }
  const { error } = await supabase!.rpc('admin_record_payout', { p_lab: labId, p_from: from, p_to: to, p_amount: amount, p_ref: ref.trim() });
  fail(error);
}

// ───────── account deletion requests & reviews ─────────
export type DeletionRequest = { user_id: string; phone: string | null; requested_at: string };
export type Review = { booking_id: string; lab_name: string; stars: number; comment: string | null; created_at: string };

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const dDeletions: DeletionRequest[] = [{ user_id: 'u-demo', phone: '+201001234567', requested_at: hoursAgo(30) }];
const dReviews: Review[] = [
  { booking_id: 'b1', lab_name: 'معمل (أ) – مثال', stars: 5, comment: 'السحب كان سريع والنتيجة نزلت في ميعادها.', created_at: hoursAgo(5) },
  { booking_id: 'b2', lab_name: 'معمل (ب) – مثال', stars: 4, comment: null, created_at: hoursAgo(28) },
  { booking_id: 'b3', lab_name: 'معمل (أ) – مثال', stars: 3, comment: 'استنيت نص ساعة في الاستقبال.', created_at: hoursAgo(70) },
];

export async function listDeletionRequests(): Promise<DeletionRequest[]> {
  if (isDemo) return dDeletions;
  const { data, error } = await supabase!
    .from('account_deletion_requests')
    .select('user_id, requested_at, profile:profiles(phone)')
    .order('requested_at');
  fail(error);
  return (data ?? []).map((r: any) => ({ user_id: r.user_id, requested_at: r.requested_at, phone: r.profile?.phone ?? null }));
}

export async function listReviews(): Promise<Review[]> {
  if (isDemo) return dReviews;
  const { data, error } = await supabase!
    .from('lab_reviews')
    .select('booking_id, stars, comment, created_at, lab:labs(name_ar)')
    .order('created_at', { ascending: false })
    .limit(200);
  fail(error);
  return (data ?? []).map((r: any) => ({ ...r, lab_name: r.lab?.name_ar ?? '—' }));
}

// ───────── prescriptions sent in the app ─────────
export type CatalogTest = { id: string; code: string; name_ar: string; name_en: string | null; kind: 'lab' | 'radiology' };
export type PrescriptionStatus = 'new' | 'replied';
export type Prescription = {
  id: string; file_path: string; note: string | null; status: PrescriptionStatus; reply_ar: string | null; test_ids: string[];
  created_at: string; replied_at: string | null; customer_name: string | null; phone: string | null;
};
export const MAX_REPLY = 500;

const dTests: CatalogTest[] = [
  { id: 't1', code: 'CBC', name_ar: 'صورة دم كاملة', name_en: 'Complete Blood Count', kind: 'lab' },
  { id: 't2', code: 'FBS', name_ar: 'سكر صائم', name_en: 'Fasting Blood Sugar', kind: 'lab' },
  { id: 't3', code: 'HBA1C', name_ar: 'سكر تراكمي', name_en: 'HbA1c', kind: 'lab' },
  { id: 't4', code: 'VITD', name_ar: 'فيتامين د', name_en: '25-OH Vitamin D', kind: 'lab' },
  { id: 't5', code: 'TSH', name_ar: 'غدة درقية TSH', name_en: 'Thyroid Stimulating Hormone', kind: 'lab' },
  { id: 't6', code: 'XR-CHEST', name_ar: 'أشعة عادية على الصدر', name_en: 'Chest X-ray', kind: 'radiology' },
];
let dPrescriptions: Prescription[] = [
  { id: 'rx1', file_path: 'u-demo/rx1.jpg', note: 'الدكتور كتبها امبارح، محتاج أعرف أرخص معمل في سموحة.', status: 'new', reply_ar: null, test_ids: [], created_at: hoursAgo(1), replied_at: null, customer_name: 'أحمد محمود', phone: '+201012345678' },
  { id: 'rx2', file_path: 'u-demo/rx2.jpg', note: null, status: 'new', reply_ar: null, test_ids: [], created_at: hoursAgo(6), replied_at: null, customer_name: null, phone: '+201112223344' },
  { id: 'rx3', file_path: 'u-demo/rx3.jpg', note: 'لماما', status: 'replied', reply_ar: 'التحاليل دي لازم صيام ٨ ساعات قبلها.', test_ids: ['t2', 't3'], created_at: hoursAgo(30), replied_at: hoursAgo(28), customer_name: 'منى علي', phone: '+201223334455' },
];

/** The whole tests catalogue (small; public read), for the picker and to name the tests in a reply. */
export async function listTests(): Promise<CatalogTest[]> {
  if (isDemo) return dTests;
  const { data, error } = await supabase!.from('tests').select('id, code, name_ar, name_en, kind').order('name_ar');
  fail(error);
  return (data ?? []) as CatalogTest[];
}

export async function listPrescriptions(status: PrescriptionStatus): Promise<Prescription[]> {
  if (isDemo) return dPrescriptions.filter((r) => r.status === status).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const { data, error } = await supabase!
    .from('prescriptions')
    .select('id, file_path, note, status, reply_ar, test_ids, created_at, replied_at, owner:profiles(full_name, phone)')
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(200);
  fail(error);
  return (data ?? []).map(({ owner, ...r }: any) => ({ ...r, test_ids: r.test_ids ?? [], customer_name: owner?.full_name ?? null, phone: owner?.phone ?? null }));
}

/** A 10-minute link to the photo in the private 'prescriptions' bucket (null in demo mode: no storage). */
export async function prescriptionPhotoUrl(filePath: string): Promise<string | null> {
  if (isDemo) return null;
  const { data, error } = await supabase!.storage.from('prescriptions').createSignedUrl(filePath, 600);
  if (error || !data?.signedUrl) throw new Error('الصورة مش متاحة دلوقتي.');
  return data.signedUrl;
}

export async function replyPrescription(id: string, reply: string, testIds: string[]) {
  const text = reply.trim();
  if (!text && testIds.length === 0) throw new Error(friendly('reply_required'));
  if (text.length > MAX_REPLY) throw new Error(`الرد لازم يكون ${MAX_REPLY} حرف أو أقل.`);
  if (isDemo) {
    dPrescriptions = dPrescriptions.map((r) => (r.id === id ? { ...r, status: 'replied', reply_ar: text || null, test_ids: testIds, replied_at: new Date().toISOString() } : r));
    return;
  }
  const { error } = await supabase!.rpc('admin_reply_prescription', { p_id: id, p_reply: text, p_test_ids: testIds });
  if (error?.message.includes('already_replied')) throw new Error('الروشتة دي اترد عليها قبل كده. حدّث الصفحة.');
  if (error?.message.includes('not_found')) throw new Error('الروشتة دي مش موجودة. حدّث الصفحة.');
  fail(error);
}
