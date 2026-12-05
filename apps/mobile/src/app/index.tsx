import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { BottomNav } from '@/components/bottom-nav';
import { NoticeBanner } from '@/components/notice';
import { Button, ErrorNote, Footer, Row, Screen, Txt } from '@/components/ui';
import { listTests } from '@/lib/api';
import { egp } from '@/lib/format';
import { isDemo } from '@/lib/supabase';
import type { Test } from '@/lib/types';
import { colors, fonts, radius } from '@/theme';

export default function SearchScreen() {
  const [tests, setTests] = useState<Test[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    listTests().then(setTests).catch((e) => setError(e.message));
  }, []);

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return tests.filter((t) => t.name_ar.includes(term) || (t.name_en ?? '').toLowerCase().includes(term) || t.code.toLowerCase().includes(term));
  }, [q, tests]);

  const popular = tests.filter((t) => t.popular);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const pickedTests = tests.filter((t) => picked.includes(t.id));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen
        footer={
          picked.length > 0 ? (
            <Footer>
              <View style={{ flex: 1 }}>
                <Txt variant="small">اخترت</Txt>
                <Txt variant="bodyBold" numberOfLines={1}>{pickedTests.map((t) => t.name_ar).join(' + ')}</Txt>
              </View>
              <Button label="قارن الأسعار" onPress={() => router.push({ pathname: '/compare', params: { tests: picked.join(',') } })} />
            </Footer>
          ) : undefined
        }>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="small" style={{ color: colors.ink2 }}>{isDemo ? 'وضع تجريبي · بيانات مثال' : 'أهلًا بيك'}</Txt>
          <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Txt variant="small" style={{ color: colors.ink2 }}>مدينة نصر</Txt>
          </View>
        </Row>

        <NoticeBanner />

        <Txt variant="title" style={{ fontSize: 28, lineHeight: 38 }}>محتاج تعمل إيه؟</Txt>

        <View style={{ height: 56, borderRadius: 18, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Circle cx={11} cy={11} r={6} stroke={colors.ink} strokeWidth={2} />
            <Path d="m20 20-4.2-4.2" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />
          </Svg>
          <TextInput
            accessibilityLabel="ابحث عن تحليل أو أشعة"
            placeholder="اكتب اسم التحليل أو الأشعة"
            placeholderTextColor={colors.muted}
            value={q}
            onChangeText={setQ}
            style={{ flex: 1, fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.ink, textAlign: 'right' }}
          />
        </View>

        {error ? <ErrorNote message={error} /> : null}

        {matches.length > 0 ? (
          <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, overflow: 'hidden' }}>
            {matches.map((t, i) => (
              <TestRow key={t.id} t={t} picked={picked.includes(t.id)} onPress={() => toggle(t.id)} divider={i < matches.length - 1} />
            ))}
          </View>
        ) : q.trim() ? (
          <Txt variant="small">ملقيناش «{q}». جرّب اسم تاني، أو صوّر الروشتة.</Txt>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/prescription')}
          style={{ backgroundColor: colors.ink, borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.mintGlow, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" stroke={colors.ink} strokeWidth={2} strokeLinejoin="round" />
              <Circle cx={12} cy={13} r={3.5} stroke={colors.ink} strokeWidth={2} />
            </Svg>
          </View>
          <View style={{ flex: 1 }}>
            <Txt style={{ fontFamily: fonts.display, fontSize: 16, color: '#fff' }}>صوّر الروشتة</Txt>
            <Txt variant="small" style={{ color: colors.onInkMuted }}>وإحنا هنطلّعلك التحاليل اللي فيها ونسعّرها</Txt>
          </View>
        </Pressable>

        <Txt variant="label">الأكتر طلبًا</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {popular.map((t) => {
            const on = picked.includes(t.id);
            return (
              <Pressable
                key={t.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(t.id)}
                style={{
                  width: '48%',
                  flexGrow: 1,
                  backgroundColor: on ? colors.mintSoft : t.kind === 'radiology' ? colors.apricotSoft : colors.card,
                  borderWidth: on ? 2 : 1,
                  borderColor: on ? colors.mint : t.kind === 'radiology' ? colors.apricotSoft : colors.line,
                  borderRadius: 18,
                  padding: 14,
                  gap: 2,
                }}>
                <Txt variant="bodyBold">{t.name_ar}</Txt>
                <Txt variant="small">{t.kind === 'radiology' ? 'أشعة · ' : ''}{t.from_egp ? `من ${egp(t.from_egp)}` : 'قريب'}</Txt>
              </Pressable>
            );
          })}
        </View>
        {isDemo ? <Txt variant="small">الأسعار هنا مجرد مثال توضيحي</Txt> : null}
      </Screen>
      <BottomNav />
    </View>
  );
}

function TestRow({ t, picked, onPress, divider }: { t: Test; picked: boolean; onPress: () => void; divider: boolean }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked }}
      onPress={onPress}
      style={{ padding: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: divider ? 1 : 0, borderBottomColor: colors.line, backgroundColor: picked ? colors.mintSoft : colors.card }}>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyBold">{t.name_ar}</Txt>
        {t.name_en ? <Txt variant="small">{t.name_en}</Txt> : null}
      </View>
      <Txt variant="small" style={{ color: colors.ink2 }}>{picked ? 'اتضاف ✓' : t.from_egp ? `من ${egp(t.from_egp)}` : ''}</Txt>
    </Pressable>
  );
}
