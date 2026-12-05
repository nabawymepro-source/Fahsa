import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { linkStaff, listLabs, listStaff, unlinkStaff, type Lab, type Staff as StaffRow } from '../lib/api';

export function Staff() {
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [labs, setLabs] = useState<Lab[]>([]);
  const [email, setEmail] = useState('');
  const [lab, setLab] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listStaff().then(setRows).catch((e) => setMsg({ ok: false, text: e.message }));
    listLabs().then((l) => { setLabs(l); setLab((cur) => cur || l[0]?.id || ''); }).catch(() => {});
  }, []);
  useEffect(load, [load]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await linkStaff(email, lab);
      setMsg({ ok: true, text: `${email.trim()} يقدر يدخل لوحة المعمل دلوقتي.` });
      setEmail('');
      load();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(r: StaffRow) {
    if (!window.confirm(`تشيل ${r.email} من ${r.lab_name}؟`)) return;
    try {
      await unlinkStaff(r.user_id, r.lab_id);
      load();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    }
  }

  return (
    <>
      <header>
        <h1>موظفين المعامل</h1>
        <p className="muted">الأول اعمل للموظف حساب (إيميل وكلمة سر) من Supabase › Authentication، وبعدين اربطه بالمعمل بتاعه من هنا.</p>
      </header>
      {msg ? <div className={`note ${msg.ok ? 'ok' : ''}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div> : null}

      <form className="card row" onSubmit={submit} style={{ alignItems: 'flex-end' }}>
        <label style={{ display: 'grid', gap: 4, flex: 2, minWidth: 220 }}>
          <span className="muted">إيميل الموظف</span>
          <input className="input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label style={{ display: 'grid', gap: 4, flex: 1, minWidth: 180 }}>
          <span className="muted">المعمل</span>
          <select className="input" value={lab} onChange={(e) => setLab(e.target.value)}>
            {labs.map((l) => <option key={l.id} value={l.id}>{l.name_ar}</option>)}
          </select>
        </label>
        <button className="btn" type="submit" disabled={busy || !lab}>اربط</button>
      </form>

      {rows.length === 0 ? <div className="card muted">لسه مفيش موظفين مربوطين.</div> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>الإيميل</th><th>المعمل</th><th><span className="visually-hidden">إجراء</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.user_id}-${r.lab_id}`}>
                  <td dir="ltr" style={{ textAlign: 'right' }}>{r.email}</td>
                  <td>{r.lab_name}</td>
                  <td><button className="btn ghost sm" onClick={() => remove(r)}>شيل</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
