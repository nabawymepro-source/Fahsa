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
