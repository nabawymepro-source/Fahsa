import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { BackHeader, Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { cancelBooking, getBooking } from '@/lib/api';
import { egp } from '@/lib/format';
import { STATUS_AR, type Booking } from '@/lib/types';
import { colors, fonts } from '@/theme';

export default function VoucherScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
        {b?.status === 'cancelled' || b?.status === 'refunded' ? 'الحجز اتلغى' : paid ? 'قسيمتك جاهزة' : 'حجزك اتسجّل'}
      </Txt>
      {error ? <ErrorNote message={error} /> : null}
      {!b && !error ? <ActivityIndicator color={colors.mintGlow} /> : null}

      {b ? (
        <View style={{ backgroundColor: colors.card, borderRadius: 28, overflow: 'hidden' }}>
          <View style={{ backgroundColor: colors.mintSoft, padding: 22, gap: 12 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt style={{ fontFamily: fonts.display, fontSize: 18, color: colors.mintDeep }}>فحصة</Txt>
              <Txt variant="small" style={{ fontFamily: fonts.displayMedium, letterSpacing: 1 }}>{b.code}</Txt>
            </Row>
            <View>
              <Txt variant="small">الفحص</Txt>
              <Txt variant="heading">{b.items.map((i) => i.name_ar).join(' + ')}</Txt>
            </View>
          </View>
          <View style={{ padding: 22, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
            <Field label="المعمل" value={b.lab.name_ar} />
            <Field label="المريض" value={b.member.full_name} />
            <Field label="المبلغ" value={`${egp(b.total_egp)} · ${STATUS_AR[b.status]}`} />
            <Field label="التحضير" value={prep} />
          </View>
          <View style={{ height: 2, marginHorizontal: 24, borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: colors.line }} />
          <View style={{ padding: 22, alignItems: 'center', gap: 12 }}>
            {b.status === 'cancelled' || b.status === 'refunded' ? (
              <Txt variant="small" style={{ textAlign: 'center' }}>
                {b.status === 'refunded' ? 'الفلوس رجعتلك.' : 'لو كنت دفعت، فلوسك هترجعلك كاملة خلال ٤٨ ساعة.'}
              </Txt>
            ) : paid ? (
              <>
                <QRCode value={b.code} size={168} color={colors.ink} backgroundColor="#fff" />
                <Txt variant="small" style={{ textAlign: 'center' }}>قدّم القسيمة دي في الاستقبال</Txt>
              </>
            ) : (
              <>
                <Txt variant="bodyBold" style={{ textAlign: 'center' }}>كمّل التحويل عشان القسيمة تتفعّل</Txt>
                <Txt variant="small" style={{ textAlign: 'center' }}>
                  حوّل {egp(b.total_egp)} واكتب كود الحجز {b.code} في ملاحظة التحويل. أول ما الفلوس توصل، الـ QR هيظهر هنا.
                  {'\n'}الحجز محفوظ بنفس السعر لمدة ١٥ دقيقة.
                </Txt>
              </>
            )}
          </View>
        </View>
      ) : null}

      {cancellable ? (
        <Txt variant="small" onPress={askCancel} style={{ color: colors.onInkMuted, textAlign: 'center', textDecorationLine: 'underline' }}>
          {cancelling ? 'بيتلغى…' : 'إلغاء الحجز'}
        </Txt>
      ) : null}
      <Row>
        <Button kind="dark" style={{ flex: 1, backgroundColor: colors.inkSurface }} label="حجوزاتي" onPress={() => router.replace('/bookings')} />
        <Button style={{ flex: 1 }} label="ملف العيلة" onPress={() => router.replace('/family')} />
      </Row>
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: '50%', paddingLeft: 8 }}>
      <Txt variant="small">{label}</Txt>
      <Txt variant="bodyBold">{value}</Txt>
    </View>
  );
}
