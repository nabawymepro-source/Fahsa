// Phone reminders for periodic check-ups: a local notification a week before each due date, at 10 am.
// Local (scheduled on the phone) so it works without a push server; the database also drops an
// in-app notice (public.notify_due_checkups) for people who said no to notifications.
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import type { Checkup } from './types';

const PREFIX = 'checkup-';
let configured = false;

function configure() {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  Notifications.addNotificationResponseReceivedListener((r) => {
    if (r.notification.request.identifier.startsWith(PREFIX)) router.push('/family');
  });
}

/** Re-plans every check-up alert. `ask` shows the permission prompt (only right after the customer adds one). */
export async function syncCheckupAlerts(items: Checkup[], ask = false): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    configure();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('checkups', { name: 'تذكير التحاليل الدورية', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const planned = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(planned.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    const now = Date.now();
    for (const c of items) {
      const [y, m, d] = c.next_due_on.split('-').map(Number);
      const at = new Date(y, m - 1, d - 7, 10, 0);
      if (at.getTime() <= now) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: PREFIX + c.id,
        content: {
          title: `معاد ${c.test_name}${c.is_self ? '' : ` لـ${c.member_name}`} بعد أسبوع`,
          body: 'احجزه من لابي بالسعر النهائي.',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'checkups' },
      });
    }
  } catch {
    // Notifications are a nice-to-have; the in-app list still shows what is due.
  }
}
