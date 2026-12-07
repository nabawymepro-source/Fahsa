import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { ActivityIndicator, Alert, Platform, Pressable, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { WhatsAppLink } from '@/components/whatsapp';

import { BackHeader, Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { Logo } from '@/components/logo';
import { cancelBooking, claimPayment, demoCompleteVisit, demoConfirmPayment, getBooking, rateBooking } from '@/lib/api';
import { egp, visitLabel } from '@/lib/format';
import { isDemo } from '@/lib/supabase';
import { STATUS_AR, type Booking, type PaymentMethod } from '@/lib/types';
import { colors, fonts } from '@/theme';

export default function VoucherScreen() {
  const { id, method } = useLocalSearchParams<{ id: string; method?: PaymentMethod }>();
  const [b, setB] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getBooking(id).then(setB).catch((e) => setError(e.message));
  }, [id]);

  const paid = b && b.status !== 'pending_payment';
  const cancellable = b && (b.status === 'pending_payment' || b.status === 'paid');
  const [cancelling, setCancelling] = useState(false);

  async function doCancel() {
    setCancelling(true);
    try {
      await cancelBooking(id);
      setB(await getBooking(id));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCancelling(false);
    }
  }

  function askCancel() {
    const msg = b?.status === 'paid' ? 'فلوسك هترجعلك كاملة على نفس الوسيلة خلال ٤٨ ساعة.' : 'الحجز هيتلغى، ومفيش فلوس اتدفعت.';
    if (Platform.OS === 'web') {
      if (window.confirm(`تلغي الحجز؟ ${msg}`)) doCancel();
      return;
    }
    Alert.alert('تلغي الحجز؟', msg, [
      { text: 'لأ', style: 'cancel' },
      { text: 'ألغي الحجز', style: 'destructive', onPress: doCancel },
    ]);
  }
  const prep = b?.items.map((i) => i.prep_ar).find(Boolean) ?? 'مفيش تحضير';

  return (
    <Screen dark>
      <Row style={{ justifyContent: 'space-between' }}>
        <BackHeader dark />
        {b ? (
          <Row gap={6}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: paid && b.status !== 'cancelled' && b.status !== 'refunded' ? colors.mintGlow : colors.apricot }} />
            <Txt variant="small" style={{ color: colors.onInkMuted }}>{STATUS_AR[b.status]}</Txt>
          </Row>
        ) : null}
      </Row>
      <Txt variant="title" style={{ color: '#fff' }}>
        {b?.status === 'cancelled' || b?.status === 'refunded' ? 'الحجز اتلغى' : b?.status === 'completed' ? 'نتيجتك جاهزة' : paid ? 'قسيمتك جاهزة' : 'حجزك اتسجّل'}
      </Txt>
      {error ? <ErrorNote message={error} /> : null}
      {!b && !error ? <ActivityIndicator color={colors.mintGlow} /> : null}

      {b ? (
        <View style={{ backgroundColor: colors.card, borderRadius: 22, overflow: 'hidden' }}>
          <View style={{ backgroundColor: colors.mintSoft, padding: 16, gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={6}>
                <Logo size={20} />
                <Txt style={{ fontFamily: fonts.display, fontSize: 15.5, color: colors.mintDeep }}>لابي</Txt>
              </Row>
              <Txt variant="small" style={{ fontFamily: fonts.displayMedium, letterSpacing: 1 }}>{b.code}</Txt>
            </Row>
            <View>
              <Txt variant="small">الفحص</Txt>
              <Txt variant="heading">{b.items.map((i) => i.name_ar).join(' + ')}</Txt>
            </View>
          </View>
          <View style={{ padding: 16, flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
            <Field label="المعمل" value={b.lab.name_ar} />
            <Field label="المريض" value={b.member.full_name} />
            {b.deposit_egp != null ? (
              <>
                <Field label="العربون" value={`${egp(b.deposit_egp)} · ${paid ? 'مدفوع' : 'لسه'}`} />
                <Field label="الباقي في المعمل" value={egp(b.total_egp - b.deposit_egp)} />
              </>
            ) : (
              <Field label="المبلغ" value={`${egp(b.total_egp)} · ${STATUS_AR[b.status]}`} />
            )}
            <Field label="التحضير" value={prep} />
            <Field label="الميعاد" value={b.visit_at ? visitLabel(b.visit_at) : 'أي وقت في مواعيد المعمل'} />
            {b.home_visit ? <Field label="زيارة منزلية" value={b.home_address ?? ''} wide /> : null}
          </View>
          <View style={{ height: 2, marginHorizontal: 24, borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: colors.line }} />
          <View style={{ padding: 16, alignItems: 'center', gap: 8 }}>
            {b.status === 'cancelled' || b.status === 'refunded' ? (
              <Txt variant="small" style={{ textAlign: 'center' }}>
                {b.status === 'refunded' ? 'الفلوس رجعتلك.' : 'لو كنت دفعت، فلوسك هترجعلك كاملة خلال ٤٨ ساعة.'}
              </Txt>
            ) : b.status === 'completed' ? (
              <>
                <Txt variant="small" style={{ textAlign: 'center' }}>المعمل رفع النتيجة. هتلاقيها في ملف العيلة.</Txt>
                <Button style={{ alignSelf: 'stretch' }} label="شوف النتيجة" onPress={() => router.replace('/family')} />
              </>
            ) : paid ? (
              <>
                <QRCode value={b.code} size={140} color={colors.ink} backgroundColor="#fff" />
                <Txt variant="small" style={{ textAlign: 'center' }}>
                  {b.deposit_egp != null && b.status === 'paid' ? `قدّم القسيمة دي في الاستقبال، وادفع الباقي هناك: ${egp(b.total_egp - b.deposit_egp)}` : 'قدّم القسيمة دي في الاستقبال'}
                </Txt>
                {isDemo && b.status === 'paid' ? (
                  <Button kind="ghost" style={{ alignSelf: 'stretch' }} label="تجريبي: اعتبر الزيارة تمت" onPress={async () => { await demoCompleteVisit(id); setB(await getBooking(id)); }} />
                ) : null}
              </>
            ) : (
              <PayInstructions
                code={b.code}
                amount={b.deposit_egp ?? b.total_egp}
                method={method}
                claimed={!!b.payment_claimed_at}
                onClaim={async () => { await claimPayment(id); setB(await getBooking(id)); }}
                onDemoPaid={async () => { await demoConfirmPayment(id); setB(await getBooking(id)); }}
              />
            )}
          </View>
        </View>
      ) : null}

      {b && (b.status === 'checked_in' || b.status === 'completed') ? (
        <RateVisit stars={b.my_stars ?? null} onRate={async (n) => { await rateBooking(id, n); setB(await getBooking(id)); }} />
      ) : null}

      {cancellable ? (
        <Txt variant="small" onPress={askCancel} style={{ color: colors.onInkMuted, textAlign: 'center', textDecorationLine: 'underline' }}>
          {cancelling ? 'بيتلغى…' : 'إلغاء الحجز'}
        </Txt>
      ) : null}
      {b ? <WhatsAppLink onDark label="محتاج مساعدة في الحجز ده؟ كلّمنا على واتساب" text={`أهلًا لابي، عندي سؤال عن الحجز ${b.code}`} /> : null}
      <Row>
        <Button kind="dark" style={{ flex: 1, backgroundColor: colors.inkSurface }} label="حجوزاتي" onPress={() => router.replace('/bookings')} />
        <Button style={{ flex: 1 }} label="ملف العيلة" onPress={() => router.replace('/family')} />
      </Row>
    </Screen>
  );
}

function Field({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <View style={{ width: wide ? '100%' : '50%', paddingLeft: 8 }}>
      <Txt variant="small">{label}</Txt>
      <Txt variant="bodyBold">{value}</Txt>
    </View>
  );
}

// Where customers send the money until a payment gateway is connected. Set in .env / eas.json.
const INSTAPAY = process.env.EXPO_PUBLIC_INSTAPAY_ADDRESS; // e.g. labby@instapay
const WALLET = process.env.EXPO_PUBLIC_WALLET_NUMBER; // e.g. 01012345678 (Vodafone Cash)

function PayInstructions({ code, amount, method, claimed, onClaim, onDemoPaid }: { code: string; amount: number; method?: PaymentMethod; claimed: boolean; onClaim: () => Promise<void>; onDemoPaid: () => void }) {
  const [busy, setBusy] = useState(false);
  const ways = [
    { id: 'instapay', label: 'InstaPay', to: INSTAPAY },
    { id: 'wallet', label: 'محفظة موبايل', to: WALLET },
  ].filter((w) => !method || w.id === method);
  return (
    <View style={{ alignSelf: 'stretch', gap: 10 }}>
      <Txt variant="bodyBold" style={{ textAlign: 'center' }}>فاضل خطوة: حوّل العربون {egp(amount)}</Txt>
      {ways.map((w) => (
        <CopyRow key={w.id} label={`١. حوّل على ${w.label}`} value={w.to ?? 'الرقم لسه متضافش'} copy={w.to} />
      ))}
      <CopyRow label="٢. المبلغ بالظبط" value={egp(amount)} copy={String(amount)} />
      <CopyRow label="٣. اكتب الكود ده في ملاحظة التحويل" value={code} copy={code} accent />
      {claimed ? (
        <View style={{ backgroundColor: colors.mintSoft, borderRadius: 14, padding: 12 }}>
          <Txt variant="bodyBold" style={{ textAlign: 'center', color: colors.mintText }}>تمام، بنراجع التحويل</Txt>
          <Txt variant="small" style={{ textAlign: 'center' }}>أول ما نأكّده، الـ QR هيظهر هنا ويوصلك إشعار.</Txt>
        </View>
      ) : (
        <Button
          label="حوّلت ✓"
          loading={busy}
          onPress={async () => { setBusy(true); try { await onClaim(); } finally { setBusy(false); } }}
        />
      )}
      <Txt variant="small" style={{ textAlign: 'center' }}>لو مدفعتش العربون خلال ٢٤ ساعة، الحجز بيتلغى لوحده.</Txt>
      {isDemo ? (
        <Button kind="ghost" label="تجريبي: اعتبر الفلوس وصلت" onPress={onDemoPaid} />
      ) : null}
    </View>
  );
}

function CopyRow({ label, value, copy, accent }: { label: string; value: string; copy?: string; accent?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <View style={{ backgroundColor: accent ? colors.apricotSoft : colors.bg, borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="small">{label}</Txt>
        <Txt selectable style={{ fontFamily: fonts.displayMedium, fontSize: 15, letterSpacing: 0.5 }}>{value}</Txt>
      </View>
      {copy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`انسخ ${value}`}
          onPress={async () => { await Clipboard.setStringAsync(copy); setDone(true); setTimeout(() => setDone(false), 1500); }}
          style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }}>
          <Txt variant="small" style={{ color: colors.ink, fontFamily: fonts.bodyBold }}>{done ? 'اتنسخ ✓' : 'انسخ'}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

function RateVisit({ stars, onRate }: { stars: number | null; onRate: (n: number) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ backgroundColor: colors.inkSurface, borderRadius: 18, padding: 14, gap: 8, alignItems: 'center' }}>
      <Txt variant="bodyBold" style={{ color: '#fff', textAlign: 'center' }}>{stars ? 'شكرًا على تقييمك' : 'إيه رأيك في المعمل؟'}</Txt>
      <Row gap={6}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Txt
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${n} من ٥`}
            onPress={busy ? undefined : async () => { setBusy(true); try { await onRate(n); } finally { setBusy(false); } }}
            style={{ fontSize: 28, lineHeight: 34, color: stars && n <= stars ? colors.mintGlow : colors.onInkMuted, textAlign: 'center' }}>
            ★
          </Txt>
        ))}
      </Row>
      {!stars ? <Txt variant="small" style={{ color: colors.onInkMuted, textAlign: 'center' }}>تقييمك بيساعد عيلات تانية تختار</Txt> : null}
    </View>
  );
}
