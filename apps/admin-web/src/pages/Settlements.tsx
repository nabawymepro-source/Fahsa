import { useCallback, useEffect, useState } from 'react';

import { recordPayout, settlement, type SettlementRow } from '../lib/api';
import { arNum, egp } from '../lib/format';

// Calendar dates in Cairo time (the server groups visits by Cairo date too).
const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

export function Settlements() {
  const today = cairoToday();
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [rows, setRows] = useState<SettlementRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);

  const load = useCallback(() => {
    if (from > to) { setError('تاريخ البداية بعد تاريخ النهاية.'); return; }
    setError(null);
    settlement(from, to).then(setRows).catch((e) => setError(e.message));
  }, [from, to]);
  useEffect(load, [load]);

  const total = (k: keyof SettlementRow) => (rows ?? []).reduce((a, r) => a + Number(r[k]), 0);
  const remaining = (r: SettlementRow) => Math.max(r.payable_egp - r.paid_out_egp, 0);

  async function pay(r: SettlementRow) {
    setBusy(true);
    setError(null);
    try {
      await recordPayout(r.lab_id, from, to, remaining(r), ref);
      setOk(`اتسجّل تحويل ${egp(remaining(r))} لـ ${r.lab_name}.`);
      setOpen(null);
      setRef('');
      load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const head = ['lab', 'bookings', 'gross_egp', 'commission_egp', 'payable_egp', 'paid_out_egp', 'remaining_egp'];
    const lines = (rows ?? []).map((r) => [`"${r.lab_name.replace(/"/g, '""')}"`, r.bookings, r.gross_egp, r.commission_egp, r.payable_egp, r.paid_out_egp, remaining(r)].join(','));
    const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `labby-settlement-${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <header>
        <h1>التسويات</h1>
        <p className="muted">المستحق لكل معمل عن الزيارات اللي اتعملت فعلًا في الفترة دي (بتوقيت القاهرة). حوّل للمعمل من البنك، وبعدين سجّل رقم التحويل هنا.</p>
      </header>
      <div className="card row" style={{ alignItems: 'flex-end' }}>
        <label style={{ display: 'grid', gap: 4 }}><span className="muted">من</span><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ height: 44 }} /></label>
        <label style={{ display: 'grid', gap: 4 }}><span className="muted">لحد</span><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ height: 44 }} /></label>
        <button className="btn ghost" onClick={exportCsv} disabled={!rows?.length} style={{ marginInlineStart: 'auto' }}>نزّل CSV</button>
      </div>
      {error ? <div className="note" role="alert">{error}</div> : null}
      {ok ? <div className="note ok" role="status">{ok}</div> : null}
      {rows && rows.length === 0 ? <div className="card muted">مفيش زيارات اتعملت في الفترة دي.</div> : null}
      {rows && rows.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>المعمل</th><th>زيارات</th><th>الإجمالي</th><th>عمولة لابي</th><th>المستحق</th><th>اتحوّل</th><th><span className="visually-hidden">إجراء</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.lab_id}>
                  <td style={{ fontWeight: 600 }}>{r.lab_name}</td>
                  <td className="num">{arNum(r.bookings)}</td>
                  <td className="num">{egp(r.gross_egp)}</td>
                  <td className="num" style={{ color: 'var(--mint-text)' }}>{egp(r.commission_egp)}</td>
                  <td className="num">{egp(r.payable_egp)}</td>
                  <td className="num">{egp(r.paid_out_egp)}</td>
                  <td>
                    {remaining(r) === 0 ? <span className="badge">اتسوّت</span> : open === r.lab_id ? (
                      <form className="row" onSubmit={(e) => { e.preventDefault(); pay(r); }}>
                        <input className="input" aria-label="رقم التحويل البنكي" dir="ltr" placeholder="رقم التحويل" value={ref} onChange={(e) => setRef(e.target.value)} style={{ height: 40, width: 150 }} autoFocus />
                        <button className="btn sm" type="submit" disabled={busy || !ref.trim()}>سجّل {egp(remaining(r))}</button>
                      </form>
                    ) : (
                      <button className="btn dark sm" onClick={() => { setOpen(r.lab_id); setRef(''); setOk(null); }}>سجّل التحويل للمعمل</button>
                    )}
                  </td>
                </tr>
              ))}
              <tr style={{ background: 'var(--bg)' }}>
                <td style={{ fontWeight: 700 }}>الإجمالي</td>
                <td className="num">{arNum(total('bookings'))}</td>
                <td className="num">{egp(total('gross_egp'))}</td>
                <td className="num" style={{ color: 'var(--mint-text)' }}>{egp(total('commission_egp'))}</td>
                <td className="num">{egp(total('payable_egp'))}</td>
                <td className="num">{egp(total('paid_out_egp'))}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
