import { useEffect, useRef, useState, type FormEvent } from 'react';

import { checkIn, findVoucher, STATUS_AR, type Voucher } from '../lib/api';
import { arNum, egp } from '../lib/format';

// BarcodeDetector is available in Chromium-based browsers (Android, ChromeOS, recent desktop Chrome).
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
const BarcodeDetectorCtor = (globalThis as any).BarcodeDetector as (new (o: { formats: string[] }) => Detector) | undefined;

export function Reception({ onChanged }: { onChanged: () => void }) {
  const [code, setCode] = useState('');
  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  async function lookup(raw: string) {
    setBusy(true);
    setError(null);
    setDone(null);
    setVoucher(null);
    try {
      setVoucher(await findVoucher(raw));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (code.trim()) lookup(code);
  }

  async function confirm() {
    if (!voucher) return;
    setBusy(true);
    setError(null);
    try {
      await checkIn(voucher.code);
      setDone(`تمام، ${voucher.member_name} وصل. ابدأ السحب.`);
      setVoucher(null);
      setCode('');
      onChanged();
      inputRef.current?.focus();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Camera scanning (optional; a handheld QR scanner just types the code into the field).
  useEffect(() => {
    if (!scanning || !BarcodeDetectorCtor) return;
    let stream: MediaStream | null = null;
    let stop = false;
    const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        while (!stop) {
          const found = await detector.detect(v).catch(() => []);
          if (found[0]?.rawValue) {
            setScanning(false);
            setCode(found[0].rawValue);
            lookup(found[0].rawValue);
            break;
          }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch {
        setError('مقدرناش نفتح الكاميرا. اكتب الكود بإيدك.');
        setScanning(false);
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  const canCheckIn = voucher?.status === 'paid';

  return (
    <>
      <header>
        <h1>الاستقبال</h1>
        <p className="muted">اعمل سكان للـ QR اللي على قسيمة العميل، أو اكتب الكود اللي تحته.</p>
      </header>

      <form className="card" onSubmit={onSubmit} style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
        <label htmlFor="code" className="display" style={{ fontSize: 15 }}>كود القسيمة</label>
        <input
          id="code"
          ref={inputRef}
          className="input code-input"
          dir="ltr"
          autoComplete="off"
          placeholder="LB-1001"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <div className="row">
          <button className="btn" type="submit" disabled={!code.trim() || busy} style={{ flex: 1 }}>دوّر على القسيمة</button>
          {BarcodeDetectorCtor ? (
            <button className="btn ghost" type="button" onClick={() => setScanning((s) => !s)}>{scanning ? 'اقفل الكاميرا' : 'سكان بالكاميرا'}</button>
          ) : null}
        </div>
        {scanning ? <video ref={videoRef} className="scanner" muted playsInline /> : null}
      </form>

      {error ? <div className="note" role="alert" style={{ maxWidth: 560 }}>{error}</div> : null}
      {done ? <div className="note ok" role="status" style={{ maxWidth: 560 }}>{done}</div> : null}

      {voucher ? (
        <section className="card" aria-live="polite" style={{ maxWidth: 560, display: 'grid', gap: 14, borderWidth: 2, borderColor: canCheckIn ? 'var(--mint)' : 'var(--apricot)' }}>
          <div className="row between">
            <span className="num" dir="ltr">{voucher.code}</span>
            <span className={`badge ${canCheckIn ? '' : 'warn'}`}>{STATUS_AR[voucher.status]}</span>
          </div>
          <div>
            <div className="muted">المريض</div>
            <h2 style={{ fontSize: 26 }}>{voucher.member_name}</h2>
            {voucher.birth_date ? <div className="muted">تاريخ الميلاد: {arNum(voucher.birth_date)}</div> : null}
          </div>
          <div>
            <div className="muted">الفحوصات</div>
            <ul style={{ margin: '4px 0 0', paddingInlineStart: 20 }}>
              {voucher.tests.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
          {voucher.deposit_egp != null ? (
            <>
              <div className="row between">
                <span className="muted">الإجمالي</span>
                <span className="num">{egp(voucher.total_egp)}</span>
              </div>
              <div className="row between">
                <span className="muted">عربون اتدفع أونلاين</span>
                <span className="num">− {egp(voucher.deposit_egp)}</span>
              </div>
              <div className="row between">
                <strong>حصّل من العميل</strong>
                <span className="num" style={{ fontSize: 24, fontWeight: 800 }}>{egp(voucher.total_egp - voucher.deposit_egp)}</span>
              </div>
              <div className="note ok" style={{ fontSize: 14 }}>العميل دفع عربون أونلاين، وده عمولة لابي. حصّل منه الباقي بس.</div>
            </>
          ) : (
            <>
              <div className="row between">
                <span className="muted">مدفوع أونلاين</span>
                <span className="num" style={{ fontSize: 20 }}>{egp(voucher.total_egp)}</span>
              </div>
              <div className="note ok" style={{ fontSize: 14 }}>متاخدش أي فلوس من العميل. المبلغ كله اتدفع أونلاين، وهيتحوّل للمعمل في التسوية.</div>
            </>
          )}
          {canCheckIn ? (
            <button className="btn dark" onClick={confirm} disabled={busy}>تأكيد الوصول</button>
          ) : (
            <div className="note">القسيمة دي مينفعش تتستخدم: {STATUS_AR[voucher.status]}.</div>
          )}
        </section>
      ) : null}
    </>
  );
}
