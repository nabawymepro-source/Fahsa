const D = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
export const arNum = (n: number | string) => String(n).replace(/[0-9]/g, (d) => D[Number(d)]);
export const egp = (n: number) => `${arNum(n.toLocaleString('en-US'))} ج`;

export function ago(isoDate: string | null): string {
  if (!isoDate) return '—';
  const mins = Math.round((Date.now() - new Date(isoDate).getTime()) / 60_000);
  if (mins < 1) return 'دلوقتي';
  if (mins < 60) return `من ${arNum(mins)} دقيقة`;
  const h = Math.round(mins / 60);
  if (h < 24) return h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : `من ${arNum(h)} ساعات`;
  const d = Math.round(h / 24);
  return d === 1 ? 'من يوم' : d === 2 ? 'من يومين' : `من ${arNum(d)} أيام`;
}
