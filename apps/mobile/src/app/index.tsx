import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { BottomNav } from '@/components/bottom-nav';
import { NoticeBanner } from '@/components/notice';
import { Button, ErrorNote, Footer, Row, Screen, Txt } from '@/components/ui';
import { AREA_NAME, listPackages, listTests } from '@/lib/api';
import { WhatsAppLink } from '@/components/whatsapp';
import { Logo } from '@/components/logo';
import { egp } from '@/lib/format';
import { isDemo } from '@/lib/supabase';
import type { Package, Test } from '@/lib/types';
import { colors, fonts, shadow } from '@/theme';

export default function SearchScreen() {
  const [tests, setTests] = useState<Test[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    listTests()
      .then((ts) => {
        setTests(ts);
        return listPackages(ts).then(setPackages);
      })
      .catch((e) => setError(e.message));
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
                <Txt variant="small">اخترت {picked.length === 1 ? 'تحليل واحد' : `${picked.length} تحاليل`}</Txt>
                <Txt variant="bodyBold" numberOfLines={1}>{pickedTests.map((t) => t.name_ar).join(' + ')}</Txt>
              </View>
              <Button label="قارن الأسعار" onPress={() => router.push({ pathname: '/compare', params: { tests: picked.join(',') } })} />
            </Footer>
          ) : undefined
        }>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Row gap={8}>
              <Logo size={26} />
              <Txt style={{ fontFamily: fonts.display, fontSize: 17.5, lineHeight: 24.5, color: colors.mint }}>لابي</Txt>
            </Row>
            <Row gap={4}>
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                <Path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" stroke={colors.muted} strokeWidth={2.2} />
              </Svg>
              <Txt variant="small">{AREA_NAME}{isDemo ? ' · بيانات مثال' : ''}</Txt>
            </Row>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="حسابي"
            onPress={() => router.push('/account')}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Circle cx={12} cy={8} r={4} stroke={colors.mint} strokeWidth={2} />
              <Path d="M4 21a8 8 0 0 1 16 0" stroke={colors.mint} strokeWidth={2} strokeLinecap="round" />
            </Svg>
          </Pressable>
        </Row>

        <NoticeBanner />

        <View style={{ gap: 6, marginTop: 4 }}>
          <Txt variant="title" style={{ fontSize: 24.5, lineHeight: 36.5 }}>{'صحتك،\nبسعر واضح.'}</Txt>
          <Txt style={{ color: colors.muted, fontSize: 12, lineHeight: 20 }}>قارن أسعار التحاليل والأشعة في معامل قريبة منك، واحجز وادفع مرة واحدة.</Txt>
        </View>

        <View style={[{ height: 50, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 10 }, shadow(1)]}>
          <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
            <Circle cx={11} cy={11} r={6} stroke={colors.muted} strokeWidth={2} />
            <Path d="m20 20-4.2-4.2" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" />
          </Svg>
          <TextInput
            maxFontSizeMultiplier={1.15}
            accessibilityLabel="ابحث عن تحليل أو أشعة"
            placeholder="اسم التحليل أو الأشعة"
            placeholderTextColor={colors.muted}
            value={q}
            onChangeText={setQ}
            style={{ flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.ink, textAlign: 'right' }}
          />
        </View>

        {error ? <ErrorNote message={error} /> : null}

        {matches.length > 0 ? (
          <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 22, overflow: 'hidden' }}>
            {matches.map((t, i) => (
              <TestRow key={t.id} t={t} picked={picked.includes(t.id)} onPress={() => toggle(t.id)} divider={i < matches.length - 1} />
            ))}
          </View>
        ) : q.trim() ? (
          <Txt variant="small">ملقيناش «{q}». جرّب اسم تاني، أو صوّر الروشتة.</Txt>
        ) : null}

        <Pressable accessibilityRole="button" onPress={() => router.push('/prescription')} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
          <LinearGradient
            colors={[colors.mint, colors.mintDeep]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ borderRadius: 20, padding: 14, gap: 2, overflow: 'hidden' }}>
            <View style={{ position: 'absolute', left: -40, bottom: -50, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.08)' }} />
            <Txt style={{ fontFamily: fonts.display, fontSize: 14, lineHeight: 21, color: '#fff' }}>عندك روشتة؟</Txt>
            <Txt style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11.5, lineHeight: 18.5 }}>صوّرها، وإحنا نطلّع التحاليل اللي فيها ونسعّرها لك</Txt>
            <Row gap={6} style={{ alignSelf: 'flex-start', marginTop: 8, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
                <Circle cx={12} cy={13} r={3.5} stroke="#fff" strokeWidth={2} />
              </Svg>
              <Txt style={{ color: '#fff', fontSize: 11.5, fontFamily: fonts.bodyBold }}>صوّر الروشتة</Txt>
            </Row>
          </LinearGradient>
        </Pressable>

        {packages.length > 0 ? (
          <>
            <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <Txt variant="heading" style={{ fontSize: 15 }}>باقات جاهزة</Txt>
              <Txt variant="small">احجزها مرة واحدة</Txt>
            </Row>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }} style={{ marginHorizontal: -4 }}>
              {packages.map((p) => (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${p.name_ar}، ${p.test_ids.length} تحاليل`}
                  onPress={() => router.push({ pathname: '/compare', params: { tests: p.test_ids.join(',') } })}
                  style={({ pressed }) => [{ width: 168, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 12, gap: 4, opacity: pressed ? 0.9 : 1 }]}>
                  <Txt variant="bodyBold" numberOfLines={1}>{p.name_ar}</Txt>
                  <Txt variant="small" numberOfLines={2} style={{ minHeight: 34 }}>{p.desc_ar}</Txt>
                  <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                    <Txt variant="small" style={{ color: colors.ink2 }}>{p.test_ids.length} تحاليل</Txt>
                    {p.from_egp ? <Txt style={{ fontFamily: fonts.display, fontSize: 13, lineHeight: 17.5, color: colors.mintText }}>من {egp(p.from_egp)}</Txt> : null}
                  </Row>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <Txt variant="heading" style={{ fontSize: 15 }}>الأكتر طلبًا</Txt>
          <Txt variant="small">اختار واحد أو أكتر</Txt>
        </Row>
        <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 22, overflow: 'hidden' }}>
          {popular.map((t, i) => {
            const on = picked.includes(t.id);
            const scan = t.kind === 'radiology';
            return (
              <Pressable
                key={t.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(t.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  backgroundColor: on ? colors.mintSoft : 'transparent',
                  borderBottomWidth: i < popular.length - 1 ? 1 : 0,
                  borderBottomColor: colors.line,
                }}>
                <KindIcon scan={scan} on={on} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyBold" numberOfLines={1}>{t.name_ar}</Txt>
                  <Txt variant="small">{scan ? 'أشعة' : 'تحليل'}{t.prep_ar ? ` · ${t.prep_ar}` : ''}</Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt style={{ fontFamily: fonts.display, fontSize: 13, lineHeight: 17.5 }}>{t.from_egp ? egp(t.from_egp) : 'قريب'}</Txt>
                  {t.from_egp ? <Txt variant="small" style={{ fontSize: 11 }}>يبدأ من</Txt> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        {isDemo ? <Txt variant="small">الأسعار هنا مجرد مثال توضيحي</Txt> : null}
        <WhatsAppLink label="عندك سؤال؟ كلّمنا على واتساب" text="أهلًا لابي، عندي سؤال:" />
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
      style={{ padding: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: divider ? 1 : 0, borderBottomColor: colors.line, backgroundColor: picked ? colors.mintSoft : colors.card }}>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyBold">{t.name_ar}</Txt>
        {t.name_en ? <Txt variant="small">{t.name_en}</Txt> : null}
      </View>
      <Txt variant="small" style={{ color: colors.ink2 }}>{picked ? 'اتضاف ✓' : t.from_egp ? `من ${egp(t.from_egp)}` : ''}</Txt>
    </Pressable>
  );
}

function KindIcon({ scan, on }: { scan: boolean; on: boolean }) {
  const c = on ? '#fff' : scan ? colors.apricot : colors.mint;
  return (
    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: on ? colors.mint : scan ? colors.apricotSoft : colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        {on ? (
          <Path d="m5 12 5 5 9-10" stroke={c} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        ) : scan ? (
          <>
            <Path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" stroke={c} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={12} cy={12} r={3.5} stroke={c} strokeWidth={2} />
          </>
        ) : (
          <Path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" stroke={c} strokeWidth={2} strokeLinejoin="round" />
        )}
      </Svg>
    </View>
  );
}
