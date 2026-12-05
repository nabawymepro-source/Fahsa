import { useEffect, useState } from 'react';

import { settlement, type SettlementRow } from '../lib/api';
import { arNum, egp } from '../lib/format';

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function Settlements() {
  const today = new Date();
  const [from, setFrom] = useState(iso(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(iso(today));
  const [rows, setRows] = useState<SettlementRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (from > to) { setError('تاريخ البداية بعد تاريخ النهاية.'); return; }
    setError(null);
    settlement(from, to).then(setRows).catch((e) => setError(e.message));
  }, [from, to]);

  const total = (k: keyof SettlementRow) => (rows ?? []).reduce((a, r) => a + Number(r[k]), 0);

  function exportCsv() {
    const head = ['lab', 'bookings', 'gross_egp', 'commission_egp', 'payable_egp'];
    const lines = (rows ?? []).map((r) => [`"${r.lab_name.replace(/"/g, '""')}"`, r.bookings, r.gross_egp, r.commission_egp, r.payable_egp].join(','));
    const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fahsa-settlement-${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <header>
        <h1>التسويات</h1>
        <p className="muted">اللي على فحصة لكل معمل، عن الحجوزات اللي اتعملت فعلًا (العميل وصل المعمل) في الفترة دي.</p>
      </header>
      <div className="card row" style={{ alignItems: 'flex-end' }}>
        <label style={{ display: 'grid', gap: 4 }}><span className="muted">من</span><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ height: 44 }} /></label>
        <label style={{ display: 'grid', gap: 4 }}><span className="muted">لحد</span><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ height: 44 }} /></label>
        <button className="btn ghost" onClick={exportCsv} disabled={!rows?.length} style={{ marginInlineStart: 'auto' }}>نزّل CSV</button>
      </div>
      {error ? <div className="note" role="alert">{error}</div> : null}
      {rows && rows.length === 0 ? <div className="card muted">مفيش حجوزات اتعملت في الفترة دي.</div> : null}
      {rows && rows.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>المعمل</th><th>حجوزات</th><th>الإجمالي</th><th>عمولة فحصة</th><th>المستحق للمعمل</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.lab_id}>
                  <td style={{ fontWeight: 600 }}>{r.lab_name}</td>
                  <td className="num">{arNum(r.bookings)}</td>
                  <td className="num">{egp(r.gross_egp)}</td>
                  <td className="num" style={{ color: 'var(--mint-text)' }}>{egp(r.commission_egp)}</td>
                  <td className="num">{egp(r.payable_egp)}</td>
                </tr>
              ))}
              <tr style={{ background: '#fbfaf7' }}>
                <td style={{ fontWeight: 700 }}>الإجمالي</td>
                <td className="num">{arNum(total('bookings'))}</td>
                <td className="num">{egp(total('gross_egp'))}</td>
                <td className="num" style={{ color: 'var(--mint-text)' }}>{egp(total('commission_egp'))}</td>
                <td className="num">{egp(total('payable_egp'))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
