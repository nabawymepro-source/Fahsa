import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { BackHeader, Button, Card, Chip, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { createBooking, getDeposit, getLabQuote, listMembers, needsName, setMyName } from '@/lib/api';
import { egp } from '@/lib/format';
import { useSession } from '@/lib/session';
import { RELATION_AR, type Member, type PaymentMethod, type VisitChoice } from '@/lib/types';
import { VisitPicker } from '@/components/visit-picker';
import { colors, fonts } from '@/theme';

// Card payments need a payment gateway (Paymob/Fawry), which isn't set up yet.
const METHODS: { id: PaymentMethod; title: string; sub: string; soon?: boolean }[] = [
  { id: 'instapay', title: 'InstaPay', sub: 'تحويل فوري من البنك' },
  { id: 'wallet', title: 'محفظة موبايل', sub: 'فودافون كاش، أورنج، إتصالات' },
  { id: 'card', title: 'كارت بنك', sub: 'ميزة، فيزا، ماستركارد · قريبًا', soon: true },
];

export default function CheckoutScreen() {
  const { lab, tests = '' } = useLocalSearchParams<{ lab: string; tests: string }>();
  const testIds = useMemo(() => tests.split(',').filter(Boolean), [tests]);
  const { signedIn, ready } = useSession();
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof getLabQuote>> | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [member, setMember] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('instapay');
  const [visit, setVisit] = useState<VisitChoice>({ visit_at: null, home_visit: false, home_address: null });
  const [myName, setMyNameText] = useState('');
  const [deposit, setDeposit] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    getLabQuote(lab, testIds).then(setQuote).catch((e) => setError(e.message));
    listMembers()
      .then((m) => {
        setMembers(m);
        setMember(m[0]?.id ?? null);
      })
      .catch((e) => setError(e.message));
  }, [lab, testIds, signedIn]);

  useEffect(() => {
    if (!quote) return;
    getDeposit(lab, quote.items.reduce((a, i) => a + i.price_egp, 0)).then(setDeposit).catch(() => setDeposit(null));
  }, [quote, lab]);

  if (ready && !signedIn) {
    return <Redirect href={{ pathname: '/login', params: { next: `/checkout?lab=${lab}&tests=${tests}` } }} />;
  }

  const askName = needsName(members.find((m) => m.id === member));
  const total = quote?.items.reduce((a, i) => a + i.price_egp, 0) ?? 0;
  const atLab = deposit != null ? total - deposit : null;

  async function pay() {
    if (!member) return;
    if (askName && myName.trim().length < 3) return setError('اكتب اسمك عشان المعمل يعرفك لما توصل.');
    if (visit.home_visit && !visit.home_address?.trim()) return setError('اكتب العنوان عشان الزيارة المنزلية.');
    setBusy(true);
    setError(null);
    try {
      if (askName) {
        await setMyName(member, myName);
        setMembers((ms) => ms.map((m) => (m.id === member ? { ...m, full_name: myName.trim() } : m)));
      }
      const b = await createBooking(lab, member, testIds, method, { ...visit, home_address: visit.home_visit ? visit.home_address?.trim() || null : null });
      router.replace({ pathname: '/voucher/[id]', params: { id: b.id, method } });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackHeader title="تأكيد الحجز" subtitle={quote?.lab.name_ar} />
      {!quote && !error ? <ActivityIndicator color={colors.mintText} /> : null}
      {quote ? (
        <Card>
          {quote.items.map((i) => (
            <Row key={i.test_id} style={{ justifyContent: 'space-between' }}>
              <Txt style={{ color: colors.ink2 }}>{i.name_ar}</Txt>
              <Txt variant="bodyBold">{egp(i.price_egp)}</Txt>
            </Row>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt style={{ color: colors.ink2 }}>رسوم سحب أو خدمة</Txt>
            <Txt variant="bodyBold" style={{ color: colors.mintText }}>{egp(0)}</Txt>
          </Row>
          <View style={{ borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: colors.line, paddingTop: 12, gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="bodyBold">الإجمالي النهائي</Txt>
              <Txt variant="price" style={{ fontSize: 26, lineHeight: 33 }}>{egp(total)}</Txt>
            </Row>
            {deposit != null ? (
              <View style={{ backgroundColor: colors.mintSoft, borderRadius: 14, padding: 10, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt variant="bodyBold">تدفع دلوقتي (عربون)</Txt>
                  <Txt variant="bodyBold" style={{ color: colors.mintText }}>{egp(deposit)}</Txt>
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt style={{ color: colors.ink2 }}>الباقي تدفعه في المعمل</Txt>
                  <Txt variant="bodyBold">{egp(atLab ?? 0)}</Txt>
                </Row>
              </View>
            ) : null}
          </View>
        </Card>
      ) : null}

      <Txt variant="label">الحجز لمين؟</Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        {members.map((m) => (
          <Chip key={m.id} label={m.relation === 'self' ? 'أنا' : m.full_name} selected={m.id === member} onPress={() => setMember(m.id)} />
        ))}
        <Chip label="+ فرد جديد" onPress={() => router.push('/family/add')} />
      </Row>
      {askName ? (
        <TextInput
          maxFontSizeMultiplier={1.15}
          accessibilityLabel="اسمك"
          placeholder="اسمك بالكامل، عشان المعمل يعرفك"
          placeholderTextColor={colors.muted}
          value={myName}
          onChangeText={setMyNameText}
          maxLength={80}
          style={{ height: 52, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 13, color: colors.ink, textAlign: 'right' }}
        />
      ) : null}
      {members.find((m) => m.id === member && m.relation !== 'self') ? (
        <Txt variant="small">{RELATION_AR[members.find((m) => m.id === member)!.relation]}</Txt>
      ) : null}

      <Txt variant="label">هتروح إمتى؟</Txt>
      <VisitPicker value={visit} onChange={setVisit} homeVisitAvailable={!!quote?.lab.home_visit} />

      <Txt variant="label">هتدفع العربون إزاي؟</Txt>
      {METHODS.map((m) => {
        const on = m.id === method;
        return (
          <Pressable
            key={m.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, disabled: !!m.soon }}
            disabled={m.soon}
            onPress={() => setMethod(m.id)}
            style={{ opacity: m.soon ? 0.5 : 1, backgroundColor: colors.card, borderRadius: 16, padding: 11, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: on ? 2 : 1, borderColor: on ? colors.mint : colors.line }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.mintText : colors.line, alignItems: 'center', justifyContent: 'center' }}>
              {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.mintText }} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyBold">{m.title}</Txt>
              <Txt variant="small">{m.sub}</Txt>
            </View>
          </Pressable>
        );
      })}

      {error ? <ErrorNote message={error} /> : null}
      <Txt variant="small" style={{ color: colors.ink2 }}>العربون بيثبّت حجزك وسعرك. لو لغيت قبل الفحص، بيرجعلك كامل خلال ٤٨ ساعة.</Txt>
      <Button label={deposit != null ? `احجز وادفع العربون ${egp(deposit)}` : 'احجز'} onPress={pay} loading={busy} disabled={!quote || !member || deposit == null} />
    </Screen>
  );
}
