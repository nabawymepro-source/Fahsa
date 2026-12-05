import { useEffect, useState } from 'react';

import { listPrices, updatePrice, type PriceRow } from '../lib/api';

export function Prices({ labId }: { labId: string }) {
  const [rows, setRows] = useState<PriceRow[] | null>(null);
  const [draft, setDraft] = useState<Record<string, { price: string; hours: string; active: boolean }>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    listPrices(labId)
      .then((r) => {
        setRows(r);
        setDraft(Object.fromEntries(r.map((x) => [x.test_id, { price: String(x.price_egp), hours: String(x.result_hours), active: x.active }])));
      })
      .catch((e) => setMsg({ ok: false, text: e.message }));
  }, [labId]);

  const changed = (r: PriceRow) => {
    const d = draft[r.test_id];
    return d && (d.price !== String(r.price_egp) || d.hours !== String(r.result_hours) || d.active !== r.active);
  };

  async function save(r: PriceRow) {
    const d = draft[r.test_id];
    setSaving(r.test_id);
    setMsg(null);
    try {
      const next = { test_id: r.test_id, price_egp: Number(d.price), result_hours: Number(d.hours), active: d.active };
      await updatePrice(labId, next);
      setRows((rs) => rs!.map((x) => (x.test_id === r.test_id ? { ...x, ...next } : x)));
      setMsg({ ok: true, text: `سعر «${r.name_ar}» اتحدّث. العملاء هيشوفوا السعر الجديد على طول.` });
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setSaving(null);
    }
  }

  const set = (id: string, patch: Partial<{ price: string; hours: string; active: boolean }>) =>
    setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  return (
    <>
      <header>
        <h1>الأسعار</h1>
        <p className="muted">ده السعر النهائي اللي العميل بيشوفه ويدفعه، شامل السحب. أي تغيير بيبان للعملاء على طول، والحجوزات اللي اتدفعت قبل كده مش بتتأثر.</p>
      </header>
      {msg ? <div className={`note ${msg.ok ? 'ok' : ''}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div> : null}
      {!rows ? <div className="muted">بيحمّل…</div> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>الفحص</th><th>السعر (ج)</th><th>النتيجة (ساعات)</th><th>متاح</th><th><span className="visually-hidden">حفظ</span></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const d = draft[r.test_id];
                return (
                  <tr key={r.test_id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.name_ar}</div>
                      <div className="muted" dir="ltr" style={{ textAlign: 'right' }}>{r.code}{r.kind === 'radiology' ? ' · أشعة' : ''}</div>
                    </td>
                    <td><input aria-label={`سعر ${r.name_ar}`} className="price-input num" inputMode="numeric" value={d?.price ?? ''} onChange={(e) => set(r.test_id, { price: e.target.value.replace(/\D/g, '') })} /></td>
                    <td><input aria-label={`وقت نتيجة ${r.name_ar}`} className="price-input" inputMode="numeric" value={d?.hours ?? ''} onChange={(e) => set(r.test_id, { hours: e.target.value.replace(/\D/g, '') })} /></td>
                    <td>
                      <label className="row" style={{ gap: 6, cursor: 'pointer' }}>
                        <input type="checkbox" checked={d?.active ?? false} onChange={(e) => set(r.test_id, { active: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--mint-text)' }} />
                        {d?.active ? 'متاح' : 'موقوف'}
                      </label>
                    </td>
                    <td><button className="btn sm" disabled={!changed(r) || saving === r.test_id} onClick={() => save(r)}>{saving === r.test_id ? 'بيتحفظ…' : 'احفظ'}</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
