const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** 620 → "٦٢٠", 4.7 → "٤٫٧" (Eastern Arabic digits and decimal mark, no dependency on Intl support). */
export function arNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]).replace(/\./g, '٫');
}

/** 620 → "٦٢٠ ج" */
export function egp(n: number): string {
  return `${arNum(n)} ج`;
}

/** Result time in friendly Egyptian Arabic. */
export function resultTime(hours: number): string {
  if (hours <= 1) return 'خلال ساعة';
  if (hours === 2) return 'خلال ساعتين';
  if (hours <= 10) return `خلال ${arNum(hours)} ساعات`;
  if (hours <= 24) return `خلال ${arNum(hours)} ساعة`;
  const days = Math.round(hours / 24);
  return days === 2 ? 'خلال يومين' : `خلال ${arNum(days)} أيام`;
}

const DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** 15 → "٣ م", 9 → "٩ ص" */
export function hourLabel(h: number): string {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${arNum(h12)} ${h < 12 ? 'ص' : 'م'}`;
}

/** "النهارده" / "بكرة" / "السبت ٨" */
export function dayLabel(d: Date, now = new Date()): string {
  if (sameDay(d, now)) return 'النهارده';
  const t = new Date(now);
  t.setDate(t.getDate() + 1);
  if (sameDay(d, t)) return 'بكرة';
  return `${DAYS[d.getDay()]} ${arNum(d.getDate())}`;
}

/** Visit time for vouchers and lists: "بكرة · ١١ ص" or "السبت ٨ ديسمبر · ٣ م". */
export function visitLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const day = dayLabel(d, now);
  const full = day === 'النهارده' || day === 'بكرة' ? day : `${DAYS[d.getDay()]} ${arNum(d.getDate())} ${MONTHS[d.getMonth()]}`;
  return `${full} · ${hourLabel(d.getHours())}`;
}

/** Saving in percent: 620 instead of 840 → 26. Null when there is no real saving. */
export function savePct(price: number, list?: number | null): number | null {
  if (!list || list <= price) return null;
  return Math.round((1 - price / list) * 100);
}

/** "2026-12-19" → "١٩ ديسمبر" (adds the year when it isn't this year). */
export function dateAr(iso: string, now = new Date()): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${arNum(d)} ${MONTHS[m - 1]}${y !== now.getFullYear() ? ` ${arNum(y)}` : ''}`;
}

/** Whole days from today to a "YYYY-MM-DD" date (negative when it has passed). */
export function daysUntil(iso: string, now = new Date()): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const a = Date.UTC(y, m - 1, d);
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86_400_000);
}

/** 12 → "باقي ١٢ يوم", 75 → "باقي شهرين", -3 → "متأخر ٣ أيام" */
export function dueLabel(days: number): string {
  if (days === 0) return 'المعاد النهارده';
  const n = Math.abs(days);
  const span =
    n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${arNum(n)} أيام` : n < 45 ? `${arNum(n)} يوم` : n < 75 ? 'شهر' : n < 105 ? 'شهرين' : `${arNum(Math.round(n / 30))} شهور`;
  return days > 0 ? `باقي ${span}` : `متأخر ${span}`;
}

/** Repeat period: 1 → "كل شهر", 3 → "كل ٣ شهور", 12 → "كل سنة" */
export function everyLabel(months: number): string {
  if (months === 1) return 'كل شهر';
  if (months === 2) return 'كل شهرين';
  if (months === 12) return 'كل سنة';
  return `كل ${arNum(months)} شهور`;
}

/** "منذ ٣ أيام"-style age of a review or a message. */
export function agoLabel(iso: string, now = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return 'النهارده';
  if (days === 1) return 'امبارح';
  if (days < 7) return `من ${arNum(days)} أيام`;
  if (days < 14) return 'من أسبوع';
  if (days < 30) return 'من أسبوعين';
  if (days < 60) return 'من شهر';
  if (days < 365) return `من ${arNum(Math.round(days / 30))} شهور`;
  return 'من أكتر من سنة';
}
