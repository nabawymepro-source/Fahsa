import { useRef, useState } from 'react';

import { MAX_RESULT_MB, STATUS_AR, uploadResult, type LabBooking, type Status } from '../lib/api';
import { ago, arNum, egp } from '../lib/format';

const FILTERS: { id: Status; label: string }[] = [
  { id: 'checked_in', label: 'مستنيين النتيجة' },
  { id: 'paid', label: 'مؤكد ولسه ماجاش' },
  { id: 'completed', label: 'خلصت' },
  { id: 'pending_payment', label: 'مستني الدفع' },
];

export function Bookings({ labId, bookings, onChanged }: { labId: string; bookings: LabBooking[]; onChanged: () => void }) {
  const [filter, setFilter] = useState<Status>('checked_in');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<LabBooking | null>(null);

  const count = (s: Status) => bookings.filter((b) => b.status === s).length;
  const rows = bookings.filter((b) => b.status === filter);

  function pick(b: LabBooking) {
    target.current = b;
    fileRef.current?.click();
  }

  async function onFile(file: File | undefined) {
    const b = target.current;
    if (!file || !b) return;
    setBusyId(b.id);
    setMsg(null);
    try {
      await uploadResult(labId, b.id, file);
      setMsg({ ok: true, text: `نتيجة ${b.member_name} اترفعت، والعميل هيوصله إشعار.` });
      onChanged();
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusyId(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <>
      <header>
        <h1>الحجوزات</h1>
        <p className="muted">«مستني الدفع» يعني العميل حجز ولسه مدفعش العربون. متعملش الفحص غير لما الحجز يبقى مؤكد.</p>
      </header>

      <div className="stats">
        <div className="card"><div className="muted">مستنيين النتيجة</div><div className="big-num">{arNum(count('checked_in'))}</div></div>
        <div className="card"><div className="muted">مؤكد ولسه ماجاش</div><div className="big-num">{arNum(count('paid'))}</div></div>
        <div className="card"><div className="muted">خلصت</div><div className="big-num">{arNum(count('completed'))}</div></div>
      </div>

      <div className="tabs" role="tablist" aria-label="تصفية الحجوزات">
        {FILTERS.map((f) => (
          <button key={f.id} role="tab" className="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label} ({arNum(count(f.id))})
          </button>
        ))}
      </div>

      {msg ? <div className={`note ${msg.ok ? 'ok' : ''}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div> : null}

      <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" className="visually-hidden" aria-label="ملف النتيجة" onChange={(e) => onFile(e.target.files?.[0])} />

      {rows.length === 0 ? (
        <div className="card muted">مفيش حجوزات هنا دلوقتي.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الكود</th>
                <th>المريض</th>
                <th>الفحوصات</th>
                <th>الميعاد</th>
                <th>المبلغ</th>
                <th>{filter === 'pending_payment' ? 'اتحجز' : filter === 'paid' ? 'اتدفع' : filter === 'checked_in' ? 'وصل' : 'خلصت'}</th>
                <th><span className="visually-hidden">إجراء</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td className="num" dir="ltr" style={{ textAlign: 'right' }}>{b.code}</td>
                  <td>
                    {b.member_name}
                    {b.contact_phone ? <div><a href={`tel:+${b.contact_phone}`} dir="ltr" style={{ color: 'var(--ink-2)', fontSize: 13 }}>{b.contact_phone.replace(/^20/, '0')}</a></div> : null}
                  </td>
                  <td>{b.tests.join('، ')}</td>
                  <td>
                    {b.visit_at ? visitTime(b.visit_at) : <span className="muted">أي وقت</span>}
                    {b.home_visit ? <div className="badge" title={b.home_address ?? ''} style={{ marginTop: 4 }}>زيارة منزلية</div> : null}
                    {b.home_visit && b.home_address ? <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{b.home_address}</div> : null}
                  </td>
                  <td className="num">
                    {egp(b.total_egp)}
                    {b.deposit_egp != null ? <div className="muted" style={{ fontSize: 12 }}>يتحصّل {egp(b.total_egp - b.deposit_egp)}</div> : null}
                  </td>
                  <td className="muted">{ago(filter === 'pending_payment' ? (b.created_at ?? null) : filter === 'paid' ? b.paid_at : filter === 'checked_in' ? b.checked_in_at : b.completed_at)}</td>
                  <td>
                    {b.status === 'checked_in' ? (
                      <button className="btn sm" onClick={() => pick(b)} disabled={busyId === b.id}>{busyId === b.id ? 'بيترفع…' : 'ارفع النتيجة'}</button>
                    ) : (
                      <span className="badge">{STATUS_AR[b.status]}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted">النتيجة لازم تكون PDF أو صورة، وأقصى حجم {arNum(MAX_RESULT_MB)} ميجا.</p>
    </>
  );
}

function visitTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric' });
}
