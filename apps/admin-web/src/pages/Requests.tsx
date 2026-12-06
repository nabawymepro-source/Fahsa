import { useEffect, useState } from 'react';

import { listDeletionRequests, listReviews, type DeletionRequest, type Review } from '../lib/api';
import { arNum } from '../lib/format';

const fmt = (iso: string) => new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

/** Customer reviews of labs, and account deletion requests (finish them within 30 days). */
export function Requests() {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [deletions, setDeletions] = useState<DeletionRequest[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    listReviews().then(setReviews).catch((e) => setErr(e.message));
    listDeletionRequests().then(setDeletions).catch((e) => setErr(e.message));
  }, []);

  const avg = reviews?.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : null;

  return (
    <>
      <header>
        <h1>التقييمات والطلبات</h1>
        <p className="muted">رأي العملاء في المعامل، وطلبات مسح الحساب.</p>
      </header>
      {err ? <div className="note" role="alert">{err}</div> : null}

      <h2>التقييمات {avg ? <span className="muted">· المتوسط ★ {arNum(avg.toFixed(1))} من {arNum(reviews!.length)}</span> : null}</h2>
      {reviews && reviews.length === 0 ? <div className="card muted">لسه مفيش تقييمات.</div> : null}
      {reviews && reviews.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>المعمل</th><th>التقييم</th><th>التعليق</th><th>إمتى</th></tr></thead>
            <tbody>
              {reviews.map((r) => (
                <tr key={r.booking_id}>
                  <td>{r.lab_name}</td>
                  <td aria-label={`${r.stars} من ٥`} style={{ color: 'var(--apricot, #B7832F)', whiteSpace: 'nowrap' }}>{'★'.repeat(r.stars)}<span className="muted">{'★'.repeat(5 - r.stars)}</span></td>
                  <td>{r.comment ?? <span className="muted">—</span>}</td>
                  <td className="muted">{fmt(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <h2 style={{ marginTop: 28 }}>طلبات مسح الحساب</h2>
      <p className="muted">امسح الحساب من Supabase › Authentication خلال ٣٠ يوم من الطلب. الحجوزات المدفوعة بتفضل للحسابات.</p>
      {deletions && deletions.length === 0 ? <div className="card muted">مفيش طلبات.</div> : null}
      {deletions && deletions.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>رقم الموبايل</th><th>اتطلب</th><th>آخر ميعاد</th></tr></thead>
            <tbody>
              {deletions.map((d) => (
                <tr key={d.user_id}>
                  <td className="num" dir="ltr" style={{ textAlign: 'right' }}>{d.phone ?? d.user_id}</td>
                  <td className="muted">{fmt(d.requested_at)}</td>
                  <td>{fmt(new Date(new Date(d.requested_at).getTime() + 30 * 86_400_000).toISOString())}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
