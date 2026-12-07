import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { amIAdmin, currentSession, isDemo, overview, signIn, signOut, type Overview } from './lib/api';
import { arNum, egp } from './lib/format';
import { Labs } from './pages/Labs';
import { Payments } from './pages/Payments';
import { Prescriptions } from './pages/Prescriptions';
import { Requests } from './pages/Requests';
import { Settlements } from './pages/Settlements';
import { Staff } from './pages/Staff';

type Page = 'home' | 'payments' | 'prescriptions' | 'labs' | 'staff' | 'settlements' | 'requests';
const PAGES: { id: Page; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'payments', label: 'المدفوعات' },
  { id: 'prescriptions', label: 'الروشتات' },
  { id: 'labs', label: 'المعامل' },
  { id: 'staff', label: 'الموظفين' },
  { id: 'settlements', label: 'التسويات' },
  { id: 'requests', label: 'التقييمات والطلبات' },
];

export default function App() {
  const [state, setState] = useState<'loading' | 'out' | 'denied' | 'in'>('loading');
  const [page, setPage] = useState<Page>('home');
  const [stats, setStats] = useState<Overview | null>(null);

  const enter = useCallback(async () => setState((await amIAdmin()) ? 'in' : 'denied'), []);
  useEffect(() => {
    currentSession().then((ok) => (ok ? enter() : setState('out')));
  }, [enter]);

  const refresh = useCallback(() => {
    if (state === 'in') overview().then(setStats).catch(() => {});
  }, [state]);
  useEffect(refresh, [refresh]);

  const out = () => signOut().then(() => setState('out'));

  if (state === 'loading') return null;
  if (state === 'out') return <Login onIn={enter} />;
  if (state === 'denied') {
    return (
      <main className="main" style={{ maxWidth: 520, margin: '10vh auto' }}>
        <h1>الحساب ده مش أدمن</h1>
        <p className="muted">لوحة الأدمن لفريق لابي بس.</p>
        <button className="btn ghost" onClick={out}>تسجيل خروج</button>
      </main>
    );
  }

  return (
    <div className="shell">
      <nav className="side" aria-label="القايمة">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="32" height="32" alt="" />
          <div>لابي<small>لوحة الأدمن</small></div>
        </div>
        {PAGES.map((p) => (
          <button key={p.id} className="nav-btn" aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
            {p.label}
            {p.id === 'payments' && stats?.pending ? <span className="badge warn" style={{ marginInlineStart: 8 }}>{arNum(stats.pending)}</span> : null}
          </button>
        ))}
        <div className="who">
          {isDemo ? <div>وضع تجريبي · بيانات مثال</div> : null}
          <button className="nav-btn" style={{ padding: '8px 0' }} onClick={out}>تسجيل خروج</button>
        </div>
      </nav>
      <main className="main">
        {page === 'home' ? <Home stats={stats} go={setPage} /> : null}
        {page === 'payments' ? <Payments onChanged={refresh} /> : null}
        {page === 'prescriptions' ? <Prescriptions /> : null}
        {page === 'labs' ? <Labs /> : null}
        {page === 'staff' ? <Staff /> : null}
        {page === 'settlements' ? <Settlements /> : null}
        {page === 'requests' ? <Requests /> : null}
      </main>
    </div>
  );
}

function Home({ stats, go }: { stats: Overview | null; go: (p: Page) => void }) {
  return (
    <>
      <header>
        <h1>الرئيسية</h1>
        <p className="muted">أهم حاجة كل يوم: متسيبش تحويل مستني تأكيد، عشان القسيمة متتفعّلش غير بعد التأكيد.</p>
      </header>
      {!stats ? <div className="muted">بيحمّل…</div> : (
        <>
          <div className="stats">
            <button className="card" onClick={() => go('payments')} style={{ textAlign: 'right', cursor: 'pointer', borderColor: stats.pending ? 'var(--apricot)' : undefined, borderWidth: stats.pending ? 2 : 1 }}>
              <div className="muted">تحويلات مستنية تأكيد</div>
              <div className="big-num">{arNum(stats.pending)}</div>
            </button>
            <div className="card"><div className="muted">مدفوع ولسه ماراحش المعمل</div><div className="big-num">{arNum(stats.paidNotVisited)}</div></div>
            <div className="card"><div className="muted">حجوزات النهارده</div><div className="big-num">{arNum(stats.today)}</div></div>
          </div>
          <div className="stats">
            <div className="card"><div className="muted">قيمة الحجوزات اللي اتعملت الشهر ده</div><div className="big-num" style={{ fontSize: 30 }}>{egp(stats.monthGross)}</div></div>
            <div className="card"><div className="muted">عمولة لابي الشهر ده</div><div className="big-num" style={{ fontSize: 30, color: 'var(--mint-text)' }}>{egp(stats.monthCommission)}</div></div>
          </div>
          <div className="card" style={{ display: 'grid', gap: 8 }}>
            <h2 style={{ fontSize: 17 }}>هدف مرحلة التحقق</h2>
            <p className="muted" style={{ margin: 0 }}>٣٠ حجز مدفوع في ٦ أسابيع، ومتوسط تقييم ٤ أو أكتر، و٣ عملاء على الأقل حجزوا تاني. لسه بنتابعه في شيت التحقق لحد ما التطبيق يتوصل بالبيانات الحقيقية.</p>
          </div>
        </>
      )}
    </>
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
          <div>لابي<small style={{ color: 'var(--muted)' }}>لوحة الأدمن</small></div>
        </div>
        <h1 style={{ fontSize: 24 }}>دخول فريق لابي</h1>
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
