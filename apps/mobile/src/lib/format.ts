const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** 620 → "٦٢٠" (Eastern Arabic digits, no dependency on Intl support). */
export function arNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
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
