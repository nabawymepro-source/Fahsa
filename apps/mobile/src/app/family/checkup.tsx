import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/icons';
import { BackHeader, Button, Chip, ErrorNote, Footer, Row, Screen, Txt } from '@/components/ui';
import { addMonths, listCheckups, listMembers, listTests, saveCheckup } from '@/lib/api';
import { syncCheckupAlerts } from '@/lib/checkup-alerts';
import { dateAr, daysUntil, dueLabel, everyLabel } from '@/lib/format';
import type { Member, Test } from '@/lib/types';
import { colors, fonts, shadow } from '@/theme';

const EVERY = [1, 2, 3, 4, 6, 12];
const AGO: { months: number; label: string }[] = [
  { months: 0, label: 'النهارده' },
  { months: 1, label: 'من شهر' },
  { months: 2, label: 'من شهرين' },
  { months: 3, label: 'من ٣ شهور' },
  { months: 6, label: 'من ٦ شهور' },
  { months: 12, label: 'من سنة' },
];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Add a test that one family member repeats every few months; we remind them a week before. */
export default function AddCheckupScreen() {
  const params = useLocalSearchParams<{ member?: string }>();
  const [members, setMembers] = useState<Member[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [member, setMember] = useState<string | null>(params.member ?? null);
  const [test, setTest] = useState<string | null>(null);
  const [every, setEvery] = useState(3);
  const [ago, setAgo] = useState(0);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMembers()
      .then((ms) => {
        setMembers(ms);
        setMember((cur) => cur ?? ms.find((m) => m.relation === 'self')?.id ?? ms[0]?.id ?? null);
      })
      .catch((e) => setError(e.message));
    listTests()
      .then((ts) => setTests(ts.filter((t) => t.kind === 'lab')))
      .catch((e) => setError(e.message));
  }, []);

  const options = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = term
      ? tests.filter((t) => t.name_ar.includes(term) || (t.name_en ?? '').toLowerCase().includes(term) || t.code.toLowerCase().includes(term))
      : tests.filter((t) => t.popular);
    const chosen = tests.find((t) => t.id === test);
    return chosen && !list.includes(chosen) ? [chosen, ...list] : list;
  }, [q, tests, test]);

  const last = addMonths(today(), -ago);
  const next = addMonths(last, every);
  const days = daysUntil(next);
  const chosenName = tests.find((t) => t.id === test)?.name_ar;

  async function save() {
    if (!member || !test) return;
    setBusy(true);
    setError(null);
    try {
      await saveCheckup({ member_id: member, test_id: test, every_months: every, last_done_on: last });
      const all = await listCheckups();
      await syncCheckupAlerts(all, true);
      router.canGoBack() ? router.back() : router.replace('/family');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <Footer>
          <View style={{ flex: 1 }}>
            <Txt variant="small">المعاد الجاي</Txt>
            <Txt variant="bodyBold" numberOfLines={1}>{test ? `${dateAr(next)} · ${dueLabel(days)}` : 'اختار التحليل'}</Txt>
          </View>
          <Button label="احفظ" disabled={!member || !test} loading={busy} onPress={save} />
        </Footer>
      }>
      <BackHeader title="ضيف متابعة دورية" subtitle="ونفكّرك قبل المعاد بأسبوع" />

      {members.length > 1 ? (
        <>
          <Txt variant="label">لمين؟</Txt>
          <Row style={{ flexWrap: 'wrap' }}>
            {members.map((m) => (
              <Chip key={m.id} label={m.relation === 'self' ? 'أنا' : m.full_name} selected={member === m.id} onPress={() => setMember(m.id)} />
            ))}
          </Row>
        </>
      ) : null}

      <Txt variant="label">التحليل</Txt>
      <View style={[{ height: 48, borderRadius: 999, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 }, shadow(1)]}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput
          maxFontSizeMultiplier={1.15}
          accessibilityLabel="دوّر على التحليل"
          placeholder="سكر تراكمي، وظائف كلى، فيتامين د…"
          placeholderTextColor={colors.muted}
          value={q}
          onChangeText={setQ}
          style={{ flex: 1, fontFamily: fonts.body, fontSize: 12.5, color: colors.ink, textAlign: 'right' }}
        />
      </View>
      <View style={{ backgroundColor: colors.card, borderRadius: 22, overflow: 'hidden' }}>
        {options.slice(0, 8).map((t, i) => {
          const on = t.id === test;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => setTest(t.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 1.5, borderColor: on ? colors.ink : colors.line }} />
              <Txt variant={on ? 'bodyBold' : 'body'} style={{ flex: 1 }} numberOfLines={1}>{t.name_ar}</Txt>
            </Pressable>
          );
        })}
        {options.length === 0 ? <Txt variant="small" style={{ padding: 14 }}>ملقيناش «{q}». جرّب اسم تاني.</Txt> : null}
      </View>

      <Txt variant="label">بيتعمل كل قد إيه؟</Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        {EVERY.map((m) => (
          <Chip key={m} label={everyLabel(m)} selected={every === m} onPress={() => setEvery(m)} />
        ))}
      </Row>

      <Txt variant="label">آخر مرة عملته</Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        {AGO.map((a) => (
          <Chip key={a.months} label={a.label} selected={ago === a.months} onPress={() => setAgo(a.months)} />
        ))}
      </Row>

      {test ? (
        <View style={{ backgroundColor: colors.mintSoft, borderRadius: 22, padding: 14, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name="bell" size={20} color={colors.mintText} strokeWidth={1.8} />
          <Txt style={{ flex: 1, color: colors.ink }}>
            {days <= 7
              ? `معاد ${chosenName} ${days < 0 ? 'فات' : 'قرّب'}، هنفكّرك في التطبيق من النهارده.`
              : `هنفكّرك بـ${chosenName} يوم ${dateAr(shiftDays(next, -7))}، قبل المعاد بأسبوع.`}
          </Txt>
        </View>
      ) : null}

      {error ? <ErrorNote message={error} /> : null}
    </Screen>
  );
}

function shiftDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
