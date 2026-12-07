import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';

import {
  isDemo, listPrescriptions, listTests, MAX_REPLY, prescriptionPhotoUrl, replyPrescription,
  type CatalogTest, type Prescription, type PrescriptionStatus,
} from '../lib/api';
import { ago, arNum } from '../lib/format';

const TABS: { id: PrescriptionStatus; label: string }[] = [
  { id: 'new', label: 'جديدة' },
  { id: 'replied', label: 'اتردّ عليها' },
];
const fmt = (iso: string) => new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
/** Loose Arabic/English match: no diacritics, one alef, ة = ه, ى/ئ = ي, ؤ = و. */
const norm = (s: string) =>
  s.toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').trim();

/** Prescriptions customers sent from the app: our team picks the tests in them and/or writes a short reply. */
export function Prescriptions() {
  const [tab, setTab] = useState<PrescriptionStatus>('new');
  const [rows, setRows] = useState<Prescription[] | null>(null);
  const [tests, setTests] = useState<CatalogTest[] | null>(null);
  const [reload, setReload] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let live = true;
    setRows(null);
    listPrescriptions(tab)
      .then((r) => { if (live) setRows(r); })
      .catch((e) => { if (live) setMsg({ ok: false, text: e.message }); });
    return () => { live = false; };
  }, [tab, reload]);

  useEffect(() => {
    listTests().then(setTests).catch((e) => setMsg({ ok: false, text: e.message }));
  }, []);

  const byId = useMemo(() => new Map((tests ?? []).map((t) => [t.id, t])), [tests]);

  function replied(rx: Prescription) {
    setRows((rs) => (rs ?? []).filter((x) => x.id !== rx.id));
    setMsg({ ok: true, text: `الرد اتبعت${rx.customer_name ? ` لـ ${rx.customer_name}` : ''}، والعميل هيوصله إشعار.` });
  }

  return (
    <>
      <header className="row between">
        <div>
          <h1>الروشتات</h1>
          <p className="muted">روشتات العملاء اللي اتبعتت من التطبيق. اختار التحاليل اللي فيها و/أو اكتب رد قصير، والعميل هيوصله إشعار يقارن أسعارها.</p>
        </div>
        <button className="btn ghost sm" onClick={() => { setMsg(null); setReload((n) => n + 1); }}>حدّث</button>
      </header>
      {msg ? <div className={`note ${msg.ok ? 'ok' : ''}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div> : null}

      <div className="tabs" role="tablist" aria-label="تصفية الروشتات">
        {TABS.map((t) => (
          <button key={t.id} role="tab" className="tab" aria-selected={tab === t.id} onClick={() => { setMsg(null); setTab(t.id); }}>
            {t.label}
          </button>
        ))}
      </div>

      {!rows ? <div className="muted">بيحمّل…</div> : null}
      {rows && rows.length === 0 ? <div className="card muted">{tab === 'new' ? 'مفيش روشتات جديدة.' : 'لسه مفيش روشتات اتردّ عليها.'}</div> : null}
      <div style={{ display: 'grid', gap: 12 }}>
        {rows?.map((rx) => (
          <article key={rx.id} className="card row" style={{ alignItems: 'flex-start', gap: 16 }}>
            <Photo path={rx.file_path} />
            <div style={{ display: 'grid', gap: 10, flex: 1, minWidth: 240 }}>
              <div className="row between">
                <div className="row" style={{ gap: 14 }}>
                  <strong>{rx.customer_name || 'عميل'}</strong>
                  <bdi dir="ltr" className="num">{rx.phone ?? '—'}</bdi>
                </div>
                <span className="muted" title={fmt(rx.created_at)}>{fmt(rx.created_at)} · {ago(rx.created_at)}</span>
              </div>
              {rx.note ? (
                <div><span className="muted">ملاحظة العميل: </span>{rx.note}</div>
              ) : (
                <div className="muted">من غير ملاحظة.</div>
              )}
              {rx.status === 'new' ? (
                <ReplyForm rx={rx} tests={tests} onDone={() => replied(rx)} />
              ) : (
                <RepliedView rx={rx} byId={byId} loading={!tests} />
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

/** The photo from the private bucket, through a 10-minute signed link; a click opens it full size in a new tab. */
function Photo({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'none'>('loading');
  const [notImage, setNotImage] = useState(false);
  const signedAt = useRef(0);

  useEffect(() => {
    let live = true;
    prescriptionPhotoUrl(path)
      .then((u) => {
        if (!live) return;
        signedAt.current = Date.now();
        setUrl(u);
        setState(u ? 'ok' : 'none');
      })
      .catch(() => { if (live) setState('none'); });
    return () => { live = false; };
  }, [path]);

  // If the page has been open longer than the link lives, get a fresh link first
  // (the tab is opened right away, inside the click, so popup blockers allow it).
  async function open(e: MouseEvent<HTMLAnchorElement>) {
    if (Date.now() - signedAt.current < 9 * 60_000) return;
    e.preventDefault();
    const w = window.open('', '_blank');
    try {
      const u = await prescriptionPhotoUrl(path);
      signedAt.current = Date.now();
      setUrl(u);
      if (w && u) {
        w.opener = null;
        w.location.href = u;
      }
    } catch {
      w?.close();
      setState('none');
    }
  }

  const box = { width: 140, height: 180, borderRadius: 12, border: '1px solid var(--line)', background: '#faf5ee', flex: 'none' } as const;
  if (state !== 'ok' || !url) {
    return (
      <div className="muted" style={{ ...box, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 8 }}>
        {state === 'loading' ? 'بيحمّل الصورة…' : isDemo ? 'مفيش صور في الوضع التجريبي' : 'الصورة مش متاحة'}
      </div>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={open} title="افتح الصورة بالحجم الكامل" style={{ flex: 'none' }}>
      {notImage ? (
        <span className="muted" style={{ ...box, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 8, textDecoration: 'underline' }}>افتح الملف</span>
      ) : (
        <img src={url} alt="صورة الروشتة (اضغط عشان تكبّرها)" style={{ ...box, objectFit: 'cover', display: 'block' }} onError={() => setNotImage(true)} />
      )}
    </a>
  );
}

function ReplyForm({ rx, tests, onDone }: { rx: Prescription; tests: CatalogTest[] | null; onDone: () => void }) {
  const [picked, setPicked] = useState<CatalogTest[]>([]);
  const [q, setQ] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const matches = useMemo(() => {
    const s = norm(q);
    if (!s || !tests) return [];
    return tests
      .filter((t) => !picked.some((p) => p.id === t.id) && [t.name_ar, t.name_en ?? '', t.code].some((x) => norm(x).includes(s)))
      .slice(0, 8);
  }, [q, tests, picked]);

  function add(t: CatalogTest) {
    setPicked((p) => [...p, t]);
    setQ('');
    setErr(null);
  }
  const remove = (id: string) => setPicked((p) => p.filter((t) => t.id !== id));

  // Enter in the search box adds the first match instead of sending the form.
  function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (matches[0]) add(matches[0]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await replyPrescription(rx.id, reply, picked.map((t) => t.id));
      onDone();
    } catch (ex: any) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  }

  const searchId = `rx-search-${rx.id}`;
  const replyId = `rx-reply-${rx.id}`;
  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
      <label htmlFor={searchId} className="muted">التحاليل اللي في الروشتة</label>
      {picked.length ? (
        <div className="row" style={{ gap: 6 }}>
          {picked.map((t) => (
            <span key={t.id} className="chip">
              {t.name_ar}
              <button type="button" aria-label={`شيل ${t.name_ar}`} onClick={() => remove(t.id)}>×</button>
            </span>
          ))}
        </div>
      ) : null}
      <input
        id={searchId}
        className="input"
        style={{ height: 44 }}
        placeholder={tests ? 'دوّر بالاسم عربي أو إنجليزي أو بالكود (CBC)' : 'بيحمّل التحاليل…'}
        disabled={!tests}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onSearchKey}
        autoComplete="off"
      />
      {q.trim() && tests ? (
        matches.length ? (
          <div className="row" style={{ gap: 6 }} role="group" aria-label="نتايج البحث">
            {matches.map((t) => (
              <button key={t.id} type="button" className="tab" style={{ height: 36 }} onClick={() => add(t)}>
                + {t.name_ar} <span className="muted" dir="ltr">{t.code}{t.kind === 'radiology' ? ' · أشعة' : ''}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="muted">مفيش تحليل بالاسم ده.</div>
        )
      ) : null}

      <label htmlFor={replyId} className="muted">رد قصير للعميل، اختياري</label>
      <textarea
        id={replyId}
        className="input"
        rows={3}
        maxLength={MAX_REPLY}
        placeholder="رد قصير للعميل، اختياري"
        value={reply}
        onChange={(e) => setReply(e.target.value)}
      />
      <div className="muted" style={{ marginTop: -6 }}>{arNum(reply.length)} / {arNum(MAX_REPLY)}</div>

      {err ? <div className="note" role="alert">{err}</div> : null}
      <div><button className="btn" type="submit" disabled={busy}>{busy ? 'بيتبعت…' : 'ابعت الرد'}</button></div>
    </form>
  );
}

function RepliedView({ rx, byId, loading }: { rx: Prescription; byId: Map<string, CatalogTest>; loading: boolean }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div><span className="badge">اتردّ عليها{rx.replied_at ? ` ${ago(rx.replied_at)}` : ''}</span></div>
      <div className="row" style={{ gap: 6 }}>
        <span className="muted">التحاليل:</span>
        {rx.test_ids.length === 0 ? <span className="muted">—</span> : null}
        {rx.test_ids.map((id) => (
          <span key={id} className="chip">{loading ? '…' : byId.get(id)?.name_ar ?? 'تحليل مش في القايمة'}</span>
        ))}
      </div>
      <div><span className="muted">الرد: </span>{rx.reply_ar ?? <span className="muted">—</span>}</div>
    </div>
  );
}
