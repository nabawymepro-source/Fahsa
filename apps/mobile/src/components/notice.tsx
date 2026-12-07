import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Txt } from '@/components/ui';
import { listNotifications, markNotificationsRead } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { AppNotification } from '@/lib/types';
import { colors } from '@/theme';

/** Shows the newest unread notification; tapping it opens the right screen and marks all read. */
export function NoticeBanner() {
  const { signedIn } = useSession();
  const [n, setN] = useState<AppNotification | null>(null);
  const [unread, setUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      listNotifications()
        .then((all) => {
          const u = all.filter((x) => !x.read_at);
          setUnread(u.length);
          setN(u[0] ?? null);
        })
        .catch(() => {});
    }, [signedIn]),
  );

  if (!n) return null;

  async function go() {
    const target = n!;
    setN(null);
    await markNotificationsRead().catch(() => {});
    if (target.kind === 'result_ready' || target.kind === 'checkup_due') router.push('/family');
    else if (target.kind === 'prescription_replied') router.push('/prescription');
    else if (target.booking_id) router.push({ pathname: '/voucher/[id]', params: { id: target.booking_id } });
    else router.push('/bookings');
  }

  const tone = n.kind === 'booking_expired' ? colors.apricotSoft : colors.mintSoft;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={n.title_ar} onPress={go} style={{ backgroundColor: tone, borderRadius: 18, padding: 13, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: n.kind === 'booking_expired' ? colors.apricot : colors.mintText }} />
      <View style={{ flex: 1 }}>
        <Txt variant="bodyBold">{n.title_ar}</Txt>
        {n.body_ar ? <Txt variant="small" style={{ color: colors.ink2 }}>{n.body_ar}</Txt> : null}
      </View>
      {unread > 1 ? <Txt variant="small">+{unread - 1}</Txt> : null}
    </Pressable>
  );
}
