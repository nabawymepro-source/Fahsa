import { useEffect, useState } from 'react';

import { LIST_PRICE_TOO_LOW, listPrices, updatePrice, type PriceRow } from '../lib/api';

type Draft = { price: string; list: string; hours: string; active: boolean };
const listStr = (n: number | null) => (n == null ? '' : String(n));
/** The usual price is optional; when given it can't be below ours (the DB checks this too). */
const listTooLow = (d: Draft | undefined) => !!d && d.list !== '' && d.price !== '' && Number(d.list) < Number(d.price);

export function Prices({ labId }: { labId: string }) {
  const [rows, setRows] = useState<PriceRow[] | null>(null);
  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    listPrices(labId)
      .then((r) => {
        setRows(r);
        setDraft(Object.fromEntries(r.map((x) => [x.test_id, { price: String(x.price_egp), list: listStr(x.list_price_egp), hours: String(x.result_hours), active: x.active }])));
      })
      .catch((e) => setMsg({ ok: false, text: e.message }));
  }, [labId]);

  const changed = (r: PriceRow) => {
    const d = draft[r.test_id];
    return d && (d.price !== String(r.price_egp) || d.list !== listStr(r.list_price_egp) || d.hours !== String(r.result_hours) || d.active !== r.active);
  };

  async function save(r: PriceRow) {
    const d = draft[r.test_id];
    if (listTooLow(d)) {
      setMsg({ ok: false, text: `«${r.name_ar}»: ${LIST_PRICE_TOO_LOW}` });
      return;
    }
    setSaving(r.test_id);
    setMsg(null);
    try {
      const next = { test_id: r.test_id, price_egp: Number(d.price), list_price_egp: d.list === '' ? null : Number(d.list), result_hours: Number(d.hours), active: d.active };
      await updatePrice(labId, next);
      setRows((rs) => rs!.map((x) => (x.test_id === r.test_id ? { ...x, ...next } : x)));
      setMsg({ ok: true, text: `سعر «${r.name_ar}» اتحدّث. العملاء هيشوفوا السعر الجديد على طول.` });
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setSaving(null);
    }
  }

  const set = (id: string, patch: Partial<Draft>) =>
    setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  return (
    <>
      <header>
        <h1>الأسعار</h1>
        <p className="muted">ده السعر النهائي اللي العميل بيشوفه ويدفعه، شامل السحب. أي تغيير بيبان للعملاء على طول، والحجوزات اللي اتدفعت قبل كده مش بتتأثر.</p>
        <p className="muted" id="list-price-hint" style={{ margin: 0 }}><strong>السعر العادي (اختياري):</strong> السعر اللي العميل بيدفعه لو جه من غير لابي. بيظهر مشطوب جنب سعرك.</p>
      </header>
      {msg ? <div className={`note ${msg.ok ? 'ok' : ''}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div> : null}
      {!rows ? <div className="muted">بيحمّل…</div> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>الفحص</th><th>السعر (ج)</th><th>السعر العادي (ج)</th><th>النتيجة (ساعات)</th><th>متاح</th><th><span className="visually-hidden">حفظ</span></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const d = draft[r.test_id];
                const bad = listTooLow(d);
                return (
                  <tr key={r.test_id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.name_ar}</div>
                      <div className="muted" dir="ltr" style={{ textAlign: 'right' }}>{r.code}{r.kind === 'radiology' ? ' · أشعة' : ''}</div>
                    </td>
                    <td><input aria-label={`سعر ${r.name_ar}`} className="price-input num" inputMode="numeric" value={d?.price ?? ''} onChange={(e) => set(r.test_id, { price: e.target.value.replace(/\D/g, '') })} /></td>
                    <td>
                      <input
                        aria-label={`السعر العادي لـ ${r.name_ar}`}
                        aria-invalid={bad || undefined}
                        aria-describedby={bad ? `list-err-${r.test_id}` : 'list-price-hint'}
                        className="price-input num"
                        inputMode="numeric"
                        placeholder="اختياري"
                        value={d?.list ?? ''}
                        onChange={(e) => set(r.test_id, { list: e.target.value.replace(/\D/g, '') })}
                        style={bad ? { borderColor: 'var(--danger)' } : undefined}
                      />
                      {bad ? <div id={`list-err-${r.test_id}`} style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4, maxWidth: 180 }}>{LIST_PRICE_TOO_LOW}</div> : null}
                    </td>
                    <td><input aria-label={`وقت نتيجة ${r.name_ar}`} className="price-input" inputMode="numeric" value={d?.hours ?? ''} onChange={(e) => set(r.test_id, { hours: e.target.value.replace(/\D/g, '') })} /></td>
                    <td>
                      <label className="row" style={{ gap: 6, cursor: 'pointer' }}>
                        <input type="checkbox" checked={d?.active ?? false} onChange={(e) => set(r.test_id, { active: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--mint-text)' }} />
                        {d?.active ? 'متاح' : 'موقوف'}
                      </label>
                    </td>
                    <td><button className="btn sm" disabled={!changed(r) || bad || saving === r.test_id} onClick={() => save(r)}>{saving === r.test_id ? 'بيتحفظ…' : 'احفظ'}</button></td>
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
