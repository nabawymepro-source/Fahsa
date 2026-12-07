import { useCallback, useEffect, useState } from 'react';

import { confirmPayment, listPending, listToRefund, markRefunded, METHOD_AR, type AdminBooking, type Method } from '../lib/api';
import { ago, egp } from '../lib/format';

export function Payments({ onChanged }: { onChanged: () => void }) {
  const [pending, setPending] = useState<AdminBooking[] | null>(null);
  const [refunds, setRefunds] = useState<AdminBooking[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>('instapay');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    listPending().then(setPending).catch((e) => setMsg({ ok: false, text: e.message }));
    listToRefund().then(setRefunds).catch(() => {});
  }, []);
  useEffect(load, [load]);

  function start(id: string) {
    setOpen(id);
    setRef('');
    setMethod('instapay');
    setMsg(null);
  }

  async function run(b: AdminBooking, kind: 'confirm' | 'refund') {
    setBusy(true);
    setMsg(null);
    try {
      if (kind === 'confirm') await confirmPayment(b.id, method, ref);
      else await markRefunded(b.id, ref);
      setMsg({ ok: true, text: kind === 'confirm' ? `${b.code}: الدفع اتأكد، والقسيمة اتفعّلت عند العميل.` : `${b.code}: الاسترداد اتسجّل.` });
      setOpen(null);
      load();
      onChanged();
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  const expired = (b: AdminBooking) => new Date(b.hold_until).getTime() < Date.now();

  return (
    <>
      <header>
        <h1>المدفوعات</h1>
        <p className="muted">طابق كل تحويل على InstaPay أو المحفظة بكود الحجز اللي في ملاحظة التحويل وبالمبلغ، وبعدين أكّد. القسيمة بتتفعّل عند العميل على طول.</p>
      </header>
      {msg ? <div className={`note ${msg.ok ? 'ok' : ''}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div> : null}

      <h2 style={{ fontSize: 18 }}>مستنية تأكيد الدفع</h2>
      {pending && pending.length === 0 ? <div className="card muted">مفيش تحويلات مستنية.</div> : null}
      <div style={{ display: 'grid', gap: 12 }}>
        {pending?.map((b) => (
          <article key={b.id} className="card" style={{ display: 'grid', gap: 12 }}>
            <div className="row between">
              <div className="row">
                <span className="num" dir="ltr">{b.code}</span>
                {b.payment_claimed_at ? <span className="badge">العميل قال إنه حوّل</span> : null}
                {expired(b) ? <span className="badge warn">الحجز المحفوظ خلص وقته</span> : <span className="badge">محفوظ</span>}
              </div>
              <span style={{ textAlign: 'left' }}>
                <span className="num" style={{ fontSize: 22 }}>{egp(b.deposit_egp ?? b.total_egp)}</span>
                {b.deposit_egp != null ? <div className="muted" style={{ fontSize: 12 }}>عربون من {egp(b.total_egp)}</div> : null}
              </span>
            </div>
            <div className="row" style={{ gap: 18 }}>
              <span><span className="muted">المريض: </span>{b.member_name}</span>
              <span><span className="muted">الموبايل: </span><bdi dir="ltr">{b.phone ?? "—"}</bdi></span>
              <span><span className="muted">المعمل: </span>{b.lab_name}</span>
              <span className="muted">{ago(b.created_at)}</span>
            </div>
            {open === b.id ? (
              <form className="row" onSubmit={(e) => { e.preventDefault(); run(b, 'confirm'); }} style={{ alignItems: 'flex-end' }}>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span className="muted">وسيلة الدفع</span>
                  <select className="input" style={{ height: 44, width: 170 }} value={method} onChange={(e) => setMethod(e.target.value as Method)}>
                    {(Object.keys(METHOD_AR) as Method[]).map((m) => <option key={m} value={m}>{METHOD_AR[m]}</option>)}
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 4, flex: 1, minWidth: 180 }}>
                  <span className="muted">رقم العملية</span>
                  <input className="input" style={{ height: 44 }} dir="ltr" value={ref} onChange={(e) => setRef(e.target.value)} autoFocus />
                </label>
                <button className="btn" type="submit" disabled={busy || !ref.trim()}>أكّد إن المبلغ وصل</button>
                <button className="btn ghost" type="button" onClick={() => setOpen(null)}>إلغاء</button>
              </form>
            ) : (
              <div><button className="btn dark sm" onClick={() => start(b.id)}>سجّل الدفع</button></div>
            )}
          </article>
        ))}
      </div>

      <h2 style={{ fontSize: 18, marginTop: 12 }}>محتاجين استرداد</h2>
      <p className="muted" style={{ marginTop: -12 }}>حجوزات اتلغت بعد ما اتدفعت. رجّع الفلوس على نفس الوسيلة خلال ٤٨ ساعة، وبعدين سجّل رقم العملية هنا.</p>
      {refunds.length === 0 ? <div className="card muted">مفيش استردادات مستنية.</div> : null}
      <div style={{ display: 'grid', gap: 12 }}>
        {refunds.map((b) => (
          <article key={b.id} className="card" style={{ display: 'grid', gap: 10, borderColor: 'var(--apricot)' }}>
            <div className="row between">
              <span className="row"><span className="num" dir="ltr">{b.code}</span><span className="badge warn">اتلغى بعد الدفع</span></span>
              <span className="num" style={{ fontSize: 20 }}>{egp(b.deposit_egp ?? b.total_egp)}</span>
            </div>
            <div className="row" style={{ gap: 18 }}>
              <span>{b.member_name}</span>
              <bdi dir="ltr">{b.phone ?? "—"}</bdi>
              <span className="muted">اتدفع {ago(b.paid_at)}</span>
            </div>
            {open === b.id ? (
              <form className="row" onSubmit={(e) => { e.preventDefault(); run(b, 'refund'); }} style={{ alignItems: 'flex-end' }}>
                <label style={{ display: 'grid', gap: 4, flex: 1, minWidth: 180 }}>
                  <span className="muted">رقم عملية الاسترداد</span>
                  <input className="input" style={{ height: 44 }} dir="ltr" value={ref} onChange={(e) => setRef(e.target.value)} autoFocus />
                </label>
                <button className="btn" type="submit" disabled={busy || !ref.trim()}>سجّل الاسترداد</button>
                <button className="btn ghost" type="button" onClick={() => setOpen(null)}>إلغاء</button>
              </form>
            ) : (
              <div><button className="btn ghost sm" onClick={() => start(b.id)}>الفلوس رجعت</button></div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
