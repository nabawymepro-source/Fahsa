import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { WhatsAppLink } from '@/components/whatsapp';

import { BackHeader, Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { cancelBooking, demoCompleteVisit, demoConfirmPayment, getBooking, rateBooking } from '@/lib/api';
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
              <Txt style={{ fontFamily: fonts.display, fontSize: 15.5, color: colors.mintDeep }}>فحصة</Txt>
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
            <Field label="المبلغ" value={`${egp(b.total_egp)} · ${STATUS_AR[b.status]}`} />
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
                <Txt variant="small" style={{ textAlign: 'center' }}>قدّم القسيمة دي في الاستقبال</Txt>
                {isDemo && b.status === 'paid' ? (
                  <Button kind="ghost" style={{ alignSelf: 'stretch' }} label="تجريبي: اعتبر الزيارة تمت" onPress={async () => { await demoCompleteVisit(id); setB(await getBooking(id)); }} />
                ) : null}
              </>
            ) : (
              <PayInstructions code={b.code} amount={egp(b.total_egp)} method={method} onDemoPaid={async () => { await demoConfirmPayment(id); setB(await getBooking(id)); }} />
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
      {b ? <WhatsAppLink onDark label="محتاج مساعدة في الحجز ده؟ كلّمنا على واتساب" text={`أهلًا فحصة، عندي سؤال عن الحجز ${b.code}`} /> : null}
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
const INSTAPAY = process.env.EXPO_PUBLIC_INSTAPAY_ADDRESS; // e.g. fahsa@instapay
const WALLET = process.env.EXPO_PUBLIC_WALLET_NUMBER; // e.g. 01012345678 (Vodafone Cash)

function PayInstructions({ code, amount, method, onDemoPaid }: { code: string; amount: string; method?: PaymentMethod; onDemoPaid: () => void }) {
  const ways = [
    { id: 'instapay', label: 'InstaPay', to: INSTAPAY },
    { id: 'wallet', label: 'محفظة موبايل', to: WALLET },
  ].filter((w) => !method || w.id === method);
  return (
    <View style={{ alignSelf: 'stretch', gap: 10 }}>
      <Txt variant="bodyBold" style={{ textAlign: 'center' }}>حوّل {amount} عشان القسيمة تتفعّل</Txt>
      {ways.map((w) => (
        <View key={w.id} style={{ backgroundColor: colors.bg, borderRadius: 14, padding: 12, gap: 2 }}>
          <Txt variant="small">حوّل على {w.label}</Txt>
          <Txt selectable style={{ fontFamily: fonts.displayMedium, fontSize: 15, letterSpacing: 0.5 }}>
            {w.to ?? 'الرقم لسه متضافش'}
          </Txt>
        </View>
      ))}
      <View style={{ backgroundColor: colors.apricotSoft, borderRadius: 14, padding: 12, gap: 2 }}>
        <Txt variant="small">اكتب الكود ده في ملاحظة التحويل</Txt>
        <Txt selectable style={{ fontFamily: fonts.displayMedium, fontSize: 15, letterSpacing: 1 }}>{code}</Txt>
      </View>
      <Txt variant="small" style={{ textAlign: 'center' }}>
        أول ما الفلوس توصل، الـ QR هيظهر هنا. لو مدفعتش خلال ٢٤ ساعة، الحجز بيتلغى لوحده.
      </Txt>
      {isDemo ? (
        <Button kind="ghost" label="تجريبي: اعتبر الفلوس وصلت" onPress={onDemoPaid} />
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
