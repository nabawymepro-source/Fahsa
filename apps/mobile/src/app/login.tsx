import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { BackHeader, Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { Logo } from '@/components/logo';
import { toE164, useSession } from '@/lib/session';
import { isDemo } from '@/lib/supabase';
import { colors, fonts } from '@/theme';

export default function LoginScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { sendCode, verifyCode } = useSession();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const e164 = toE164(phone);

  async function onSend() {
    if (!e164) return setError('اكتب رقم موبايل مصري صحيح، زي 01012345678.');
    setBusy(true);
    setError(null);
    try {
      await sendCode(e164);
      setSent(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function onVerify() {
    setBusy(true);
    setError(null);
    try {
      await verifyCode(e164!, code);
      if (next) router.replace(next as any);
      else router.replace('/');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const input = { height: 56, borderRadius: 16, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.display, fontSize: 15.5, color: colors.ink } as const;

  return (
    <Screen>
      <BackHeader />
      <View style={{ gap: 8 }}>
        <Logo size={56} />
        <Txt variant="title" style={{ fontSize: 26, lineHeight: 36.5 }}>أهلًا بيك في لابي</Txt>
        <Txt style={{ color: colors.ink2 }}>اكتب رقم موبايلك، وهنبعتلك كود. من غير باسورد.</Txt>
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">رقم الموبايل</Txt>
        <Row style={{ flexDirection: 'row-reverse' }}>
          <View style={[input, { justifyContent: 'center', borderWidth: 1, borderColor: colors.line }]}>
            <Txt variant="bodyBold">+20</Txt>
          </View>
          <TextInput
            maxFontSizeMultiplier={1.15}
            accessibilityLabel="رقم الموبايل"
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            placeholder="010 1234 5678"
            placeholderTextColor={colors.muted}
            value={phone}
            onChangeText={setPhone}
            editable={!sent}
            style={[input, { flex: 1, borderWidth: 2, borderColor: sent ? colors.line : colors.mint, textAlign: 'left' }]}
          />
        </Row>
      </View>

      {sent ? (
        <View style={{ gap: 8 }}>
          <Txt variant="label">الكود اللي وصلك (٦ أرقام)</Txt>
          <TextInput
            maxFontSizeMultiplier={1.15}
            accessibilityLabel="كود التأكيد"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={6}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
            style={[input, { borderWidth: 2, borderColor: colors.mint, textAlign: 'center', letterSpacing: 12, fontSize: 21 }]}
          />
          {isDemo ? <Txt variant="small">وضع تجريبي: أي ٦ أرقام هتشتغل.</Txt> : null}
          <Txt variant="small" onPress={() => setSent(false)} style={{ color: colors.mintText }}>غيّر الرقم</Txt>
        </View>
      ) : null}

      {error ? <ErrorNote message={error} /> : null}

      {sent ? (
        <Button label="كمّل" onPress={onVerify} loading={busy} disabled={code.length !== 6} />
      ) : (
        <Button label="ابعتلي الكود" onPress={onSend} loading={busy} disabled={!phone} />
      )}
      <Txt variant="small" style={{ textAlign: 'center' }}>
        لما تكمّل، أنت موافق على{' '}
        <Txt variant="small" style={{ color: colors.mintText }} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })}>الشروط</Txt>
        {' '}و<Txt variant="small" style={{ color: colors.mintText }} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })}>سياسة الخصوصية</Txt>.
        بياناتك الصحية مش بنشاركها مع أي حد غير بموافقتك.
      </Txt>
    </Screen>
  );
}
