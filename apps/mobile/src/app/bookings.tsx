import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BottomNav } from '@/components/bottom-nav';
import { Badge, Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { listBookings } from '@/lib/api';
import { egp, visitLabel } from '@/lib/format';
import { useSession } from '@/lib/session';
import { STATUS_AR, type Booking } from '@/lib/types';
import { colors } from '@/theme';

export default function BookingsScreen() {
  const { signedIn } = useSession();
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      listBookings().then(setItems).catch((e) => setError(e.message));
    }, [signedIn]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <Txt variant="title">حجوزاتي</Txt>
        {!signedIn ? (
          <View style={{ gap: 12 }}>
            <Txt style={{ color: colors.ink2 }}>سجّل دخول عشان تشوف حجوزاتك وقسايمك.</Txt>
            <Button label="سجّل برقم الموبايل" onPress={() => router.push({ pathname: '/login', params: { next: '/bookings' } })} />
          </View>
        ) : null}
        {error ? <ErrorNote message={error} /> : null}
        {items && items.length === 0 ? (
          <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 18, gap: 10, alignItems: 'center' }}>
            <Txt variant="heading" style={{ textAlign: 'center' }}>لسه معندكش حجوزات</Txt>
            <Button label="ابحث عن تحليل" onPress={() => router.replace('/')} />
          </View>
        ) : null}
        {items?.map((b) => (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/voucher/[id]', params: { id: b.id } })}
            style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 13, gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="bodyBold" style={{ flex: 1 }} numberOfLines={1}>{b.items.map((i) => i.name_ar).join(' + ')}</Txt>
              <Badge label={STATUS_AR[b.status]} tone={b.status === 'pending_payment' ? 'apricot' : 'mint'} />
            </Row>
            <Txt variant="small">{b.lab.name_ar} · {b.member.full_name} · {b.code}</Txt>
            {b.visit_at || b.home_visit ? (
              <Txt variant="small" style={{ color: colors.ink2 }}>
                {b.home_visit ? 'زيارة منزلية' : 'في المعمل'}{b.visit_at ? ` · ${visitLabel(b.visit_at)}` : ''}
              </Txt>
            ) : null}
            <Txt variant="heading">{egp(b.total_egp)}</Txt>
          </Pressable>
        ))}
      </Screen>
      <BottomNav />
    </View>
  );
}
