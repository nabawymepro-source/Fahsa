import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { listAreas, listLabs, saveLab, setAreaActive, type Area, type Lab, type LabInput } from '../lib/api';
import { arNum } from '../lib/format';

const KIND_AR = { lab: 'معمل تحاليل', radiology: 'مركز أشعة', both: 'تحاليل وأشعة' } as const;
const empty: LabInput = { name_ar: '', kind: 'lab', area_id: 'nasr_city', address_ar: '', phone: '', hours_ar: '', home_visit: false, commission_pct: 10, active: false };

export function Labs() {
  const [labs, setLabs] = useState<Lab[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<LabInput>(empty);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listLabs().then(setLabs).catch((e) => setMsg({ ok: false, text: e.message }));
    listAreas().then(setAreas).catch(() => {});
  }, []);
  useEffect(load, [load]);

  function edit(l: Lab | null) {
    setMsg(null);
    if (!l) { setForm(empty); setEditing('new'); return; }
    const { id: _id, ...rest } = l;
    setForm(rest);
    setEditing(l.id);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await saveLab(editing === 'new' ? null : editing, { ...form, address_ar: form.address_ar || null, phone: form.phone || null, hours_ar: form.hours_ar || null });
      setMsg({ ok: true, text: `«${form.name_ar}» اتحفظ.` });
      setEditing(null);
      load();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const set = <K extends keyof LabInput>(k: K, v: LabInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const areaName = (id: string) => areas.find((a) => a.id === id)?.name_ar ?? id;

  return (
    <>
      <header className="row between">
        <div>
          <h1>المعامل</h1>
          <p className="muted">المعمل مش بيظهر للعملاء غير لما يبقى «شغال»، ويكون حاطط أسعاره.</p>
        </div>
        <button className="btn" onClick={() => edit(null)}>+ معمل جديد</button>
      </header>
      {msg ? <div className={`note ${msg.ok ? 'ok' : ''}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div> : null}

      {editing ? (
        <form className="card" onSubmit={submit} style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <h2 style={{ fontSize: 18, gridColumn: '1 / -1' }}>{editing === 'new' ? 'معمل جديد' : `تعديل «${form.name_ar}»`}</h2>
          <Field label="الاسم"><input className="input" value={form.name_ar} onChange={(e) => set('name_ar', e.target.value)} required /></Field>
          <Field label="النوع">
            <select className="input" value={form.kind} onChange={(e) => set('kind', e.target.value as LabInput['kind'])}>
              {Object.entries(KIND_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="المنطقة">
            <select className="input" value={form.area_id} onChange={(e) => set('area_id', e.target.value)}>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.name_ar}</option>)}
            </select>
          </Field>
          <Field label="العنوان"><input className="input" value={form.address_ar ?? ''} onChange={(e) => set('address_ar', e.target.value)} /></Field>
          <Field label="التليفون"><input className="input" dir="ltr" value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="المواعيد"><input className="input" placeholder="٨ ص – ١٠ م" value={form.hours_ar ?? ''} onChange={(e) => set('hours_ar', e.target.value)} /></Field>
          <Field label="عمولة فحصة ٪"><input className="input" inputMode="decimal" value={String(form.commission_pct)} onChange={(e) => set('commission_pct', Number(e.target.value.replace(/[^\d.]/g, '')) || 0)} /></Field>
          <label className="row" style={{ alignSelf: 'end', minHeight: 52 }}>
            <input type="checkbox" checked={form.home_visit} onChange={(e) => set('home_visit', e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--mint-text)' }} />
            فيه زيارة منزلية
          </label>
          <label className="row" style={{ alignSelf: 'end', minHeight: 52 }}>
            <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--mint-text)' }} />
            شغال (بيظهر للعملاء)
          </label>
          <div className="row" style={{ gridColumn: '1 / -1' }}>
            <button className="btn" type="submit" disabled={busy}>احفظ</button>
            <button className="btn ghost" type="button" onClick={() => setEditing(null)}>إلغاء</button>
          </div>
        </form>
      ) : null}

      <div className="table-wrap">
        <table>
          <thead><tr><th>المعمل</th><th>المنطقة</th><th>العمولة</th><th>الحالة</th><th><span className="visually-hidden">تعديل</span></th></tr></thead>
          <tbody>
            {labs.map((l) => (
              <tr key={l.id}>
                <td><div style={{ fontWeight: 600 }}>{l.name_ar}</div><div className="muted">{KIND_AR[l.kind]}{l.home_visit ? ' · زيارة منزلية' : ''}</div></td>
                <td>{areaName(l.area_id)}</td>
                <td className="num">{arNum(l.commission_pct)}٪</td>
                <td>{l.active ? <span className="badge">شغال</span> : <span className="badge warn">موقوف</span>}</td>
                <td><button className="btn ghost sm" onClick={() => edit(l)}>تعديل</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ fontSize: 18 }}>المناطق</h2>
      <div className="row">
        {areas.map((a) => (
          <label key={a.id} className="card row" style={{ padding: '12px 16px', cursor: 'pointer' }}>
            <input type="checkbox" checked={a.active} onChange={(e) => setAreaActive(a.id, e.target.checked).then(load).catch((err) => setMsg({ ok: false, text: err.message }))} style={{ width: 18, height: 18, accentColor: 'var(--mint-text)' }} />
            {a.name_ar} {a.active ? <span className="badge">متاحة</span> : <span className="badge warn">قريب</span>}
          </label>
        ))}
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label style={{ display: 'grid', gap: 4 }}><span className="muted">{label}</span>{children}</label>;
}
