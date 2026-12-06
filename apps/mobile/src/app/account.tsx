import { Redirect, router, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BackHeader, Card, ErrorNote, Screen, Txt } from '@/components/ui';
import { requestAccountDeletion } from '@/lib/api';
import { useSession } from '@/lib/session';
import { isDemo } from '@/lib/supabase';
import { colors, fonts } from '@/theme';

const WHATSAPP = process.env.EXPO_PUBLIC_WHATSAPP_NUMBER;

/** +201012345678 → 0101 234 5678 */
function localPhone(e164: string | null) {
  if (!e164) return '';
  const d = e164.replace(/^\+20/, '0');
  // Wrapped in an LTR isolate so the digit groups don't get reordered inside Arabic text.
  return `\u2066${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}\u2069`;
}

function ask(title: string, msg: string, yes: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${msg}`)) onYes();
    return;
  }
  Alert.alert(title, msg, [
    { text: 'لأ', style: 'cancel' },
    { text: yes, style: 'destructive', onPress: onYes },
  ]);
}

export default function AccountScreen() {
  const { signedIn, ready, phone, signOut } = useSession();
  const [error, setError] = useState<string | null>(null);

  if (ready && !signedIn) return <Redirect href={{ pathname: '/login', params: { next: '/account' } }} />;

  async function onSignOut() {
    router.replace('/');
    await signOut();
  }

  function onDelete() {
    ask(
      'تمسح حسابك؟',
      'هنمسح رقمك وملف العيلة والنتايج خلال ٣٠ يوم. الحجوزات اللي لسه مدفوعة ومستخدمتهاش، الغيها الأول عشان فلوسها ترجعلك.',
      'امسح حسابي',
      async () => {
        setError(null);
        try {
          await requestAccountDeletion();
          const done = 'طلبك وصل، وهنمسح الحساب خلال ٣٠ يوم.';
          if (Platform.OS === 'web') window.alert(done);
          else Alert.alert('تمام', done);
          router.replace('/');
          await signOut();
        } catch (e: any) {
          setError(e.message);
        }
      },
    );
  }

  return (
    <Screen>
      <BackHeader title="حسابي" />
      <Card style={{ gap: 2 }}>
        <Txt variant="small">رقم الموبايل</Txt>
        <Txt style={{ fontFamily: fonts.displayMedium, fontSize: 15 }}>{localPhone(phone)}</Txt>
        {isDemo ? <Txt variant="small">وضع تجريبي</Txt> : null}
      </Card>

      <Card style={{ padding: 0, gap: 0 }}>
        <Item label="ملف العيلة والنتايج" href="/family" />
        <Item label="حجوزاتي" href="/bookings" />
        {WHATSAPP ? <Item label="كلّمنا على واتساب" onPress={() => Linking.openURL(`https://wa.me/${WHATSAPP}`)} /> : null}
        <Item label="الشروط والأحكام" href={{ pathname: '/legal/[doc]', params: { doc: 'terms' } }} />
        <Item label="سياسة الخصوصية" href={{ pathname: '/legal/[doc]', params: { doc: 'privacy' } }} last />
      </Card>

      {error ? <ErrorNote message={error} /> : null}

      <Card style={{ padding: 0, gap: 0 }}>
        <Item label="تسجيل الخروج" onPress={() => ask('تخرج من حسابك؟', 'هتحتاج كود جديد عشان تدخل تاني.', 'اخرج', onSignOut)} />
        <Item label="امسح حسابي" danger onPress={onDelete} last />
      </Card>
    </Screen>
  );
}

function Item({ label, href, onPress, danger, last }: { label: string; href?: Href; onPress?: () => void; danger?: boolean; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress ?? (() => router.push(href!))}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 13,
        paddingHorizontal: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.line,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Txt variant="bodyBold" style={danger ? { color: colors.danger } : undefined}>{label}</Txt>
      <View>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
          <Path d="m15 18-6-6 6-6" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </Pressable>
  );
}
