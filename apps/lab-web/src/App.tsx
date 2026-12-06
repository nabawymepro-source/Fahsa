import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { currentSession, getMyLab, isDemo, listBookings, signIn, signOut, type Lab, type LabBooking } from './lib/api';
import { arNum } from './lib/format';
import { Bookings } from './pages/Bookings';
import { Prices } from './pages/Prices';
import { Reception } from './pages/Reception';

type Page = 'reception' | 'bookings' | 'prices';
const PAGES: { id: Page; label: string }[] = [
  { id: 'reception', label: 'الاستقبال' },
  { id: 'bookings', label: 'الحجوزات' },
  { id: 'prices', label: 'الأسعار' },
];

export default function App() {
  const [state, setState] = useState<'loading' | 'out' | 'in'>('loading');
  const [lab, setLab] = useState<Lab | null>(null);
  const [page, setPage] = useState<Page>('reception');
  const [bookings, setBookings] = useState<LabBooking[]>([]);

  const enter = useCallback(async () => {
    const l = await getMyLab();
    setLab(l);
    setState('in');
  }, []);

  useEffect(() => {
    currentSession().then((ok) => (ok ? enter() : setState('out')));
  }, [enter]);

  const refresh = useCallback(() => {
    if (lab) listBookings(lab.id).then(setBookings).catch(() => {});
  }, [lab]);
  useEffect(refresh, [refresh]);

  if (state === 'loading') return null;
  if (state === 'out') return <Login onIn={enter} />;
  if (!lab) {
    return (
      <main className="main" style={{ maxWidth: 520, margin: '10vh auto' }}>
        <h1>الحساب ده مش مربوط بمعمل</h1>
        <p className="muted">كلّم فريق فحصة عشان يربطوا حسابك بالفرع بتاعك.</p>
        <button className="btn ghost" onClick={() => signOut().then(() => setState('out'))}>تسجيل خروج</button>
      </main>
    );
  }

  const waiting = bookings.filter((b) => b.status === 'checked_in').length;

  return (
    <div className="shell">
      <nav className="side" aria-label="القايمة">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="32" height="32" alt="" />
          <div>فحصة<small>{lab.name_ar}</small></div>
        </div>
        {PAGES.map((p) => (
          <button key={p.id} className="nav-btn" aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
            {p.label}
            {p.id === 'bookings' && waiting > 0 ? <span className="badge" style={{ marginInlineStart: 8 }}>{arNum(waiting)}</span> : null}
          </button>
        ))}
        <div className="who">
          {isDemo ? <div>وضع تجريبي · بيانات مثال</div> : null}
          <button className="nav-btn" style={{ padding: '8px 0' }} onClick={() => signOut().then(() => setState('out'))}>تسجيل خروج</button>
        </div>
      </nav>
      <main className="main">
        {page === 'reception' ? <Reception onChanged={refresh} /> : null}
        {page === 'bookings' ? <Bookings labId={lab.id} bookings={bookings} onChanged={refresh} /> : null}
        {page === 'prices' ? <Prices labId={lab.id} /> : null}
      </main>
    </div>
  );
}

function Login({ onIn }: { onIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
      onIn();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <form className="card" onSubmit={submit} style={{ width: '100%', maxWidth: 420, display: 'grid', gap: 14, padding: 28 }}>
        <div className="brand" style={{ padding: 0 }}>
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="40" height="40" alt="" />
          <div>فحصة<small style={{ color: 'var(--muted)' }}>لوحة المعمل</small></div>
        </div>
        <h1 style={{ fontSize: 24 }}>تسجيل دخول الموظفين</h1>
        <label htmlFor="email">الإيميل</label>
        <input id="email" className="input" type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label htmlFor="password">كلمة السر</label>
        <input id="password" className="input" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error ? <div className="note" role="alert">{error}</div> : null}
        <button className="btn" type="submit" disabled={busy}>{busy ? 'بيدخل…' : 'ادخل'}</button>
        {isDemo ? <p className="muted" style={{ margin: 0 }}>وضع تجريبي: أي إيميل وكلمة سر هيشتغلوا.</p> : null}
      </form>
    </main>
  );
}
