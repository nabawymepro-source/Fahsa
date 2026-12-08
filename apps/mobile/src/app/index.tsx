import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { BottomNav } from '@/components/bottom-nav';
import { CartBar } from '@/components/cart-bar';
import { Icon, type IconName } from '@/components/icons';
import { Logo } from '@/components/logo';
import { NoticeBanner } from '@/components/notice';
import { Ring } from '@/components/ring';
import { TestRow } from '@/components/test-row';
import { Badge, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { WhatsAppLink } from '@/components/whatsapp';
import { AREA_NAME, listCheckups, listPackages, listTests } from '@/lib/api';
import { cart, useCart } from '@/lib/cart';
import { syncCheckupAlerts } from '@/lib/checkup-alerts';
import { arNum, dateAr, daysUntil, dueLabel, egp, everyLabel, savePct } from '@/lib/format';
import { useSession } from '@/lib/session';
import { isDemo } from '@/lib/supabase';
import type { Checkup, Package, Test } from '@/lib/types';
import { colors, fonts, shadow } from '@/theme';

export default function HomeScreen() {
  const { signedIn } = useSession();
  const picked = useCart();
  const [tests, setTests] = useState<Test[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [checkups, setCheckups] = useState<Checkup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    listTests()
      .then((ts) => {
        setTests(ts);
        return listPackages(ts).then(setPackages);
      })
      .catch((e) => setError(e.message));
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn && !isDemo) return;
      listCheckups()
        .then((cs) => {
          setCheckups(cs);
          syncCheckupAlerts(cs);
        })
        .catch(() => {});
    }, [signedIn]),
  );

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return tests.filter((t) => t.name_ar.includes(term) || (t.name_en ?? '').toLowerCase().includes(term) || t.code.toLowerCase().includes(term));
  }, [q, tests]);

  const popular = tests.filter((t) => t.popular);
  const next = checkups.find((c) => daysUntil(c.next_due_on) <= 30);

  const searching = q.trim().length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen footer={<CartBar tests={tests} />}>
        <View style={{ gap: 26 }}>
          {/* Top: who we are, where, and the search box. */}
          <View style={{ gap: 16 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={10}>
                <Logo size={36} />
                <Row gap={5} style={{ backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, height: 36 }}>
                  <Icon name="pin" size={14} color={colors.mint} strokeWidth={2.2} />
                  <Txt style={{ fontSize: 11.5, fontFamily: fonts.bodyMedium }}>{AREA_NAME}</Txt>
                </Row>
              </Row>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="حسابي"
                onPress={() => router.push('/account')}
                style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="user" size={19} color={colors.ink} strokeWidth={1.8} />
              </Pressable>
            </Row>

            <NoticeBanner />

            <View style={{ gap: 2 }}>
              <Txt variant="small" style={{ fontSize: 12 }}>أهلًا بيك في لابي</Txt>
              <Txt style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 32 }}>{'تحاليلك وأشعتك،\nبسعر أقل وواضح.'}</Txt>
            </View>

            <View style={[{ height: 50, borderRadius: 999, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 }, shadow(1)]}>
              <Icon name="search" size={18} color={colors.muted} />
              <TextInput
                maxFontSizeMultiplier={1.15}
                accessibilityLabel="دوّر على تحليل أو أشعة"
                placeholder="دوّر على تحليل أو أشعة"
                placeholderTextColor={colors.muted}
                value={q}
                onChangeText={setQ}
                style={{ flex: 1, fontFamily: fonts.body, fontSize: 12.5, color: colors.ink, textAlign: 'right' }}
              />
              {searching ? (
                <Pressable accessibilityRole="button" accessibilityLabel="امسح البحث" onPress={() => setQ('')} hitSlop={10}>
                  <Icon name="close" size={16} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {error ? <ErrorNote message={error} /> : null}

          {searching ? (
            // While searching, show the results only, so nothing else competes with them.
            <Section title={matches.length > 0 ? `النتايج (${arNum(matches.length)})` : 'النتايج'}>
              {matches.length > 0 ? (
                matches.map((t) => <TestRow key={t.id} t={t} picked={picked.includes(t.id)} onToggle={() => cart.toggle(t.id)} />)
              ) : (
                <Txt variant="small">ملقيناش «{q}». جرّب اسم تاني، أو صوّر الروشتة وإحنا ندوّر لك.</Txt>
              )}
            </Section>
          ) : (
            <>
              <Section title="عايز تحجز إيه؟">
                <Row gap={10} style={{ alignItems: 'stretch' }}>
                  <ServiceTile icon="flask" title="تحاليل" sub="دم، سكر، هرمونات" onPress={() => router.push({ pathname: '/tests', params: { tab: 'lab' } })} />
                  <ServiceTile icon="scan" title="أشعة" sub="سونار، رنين، مقطعية" onPress={() => router.push({ pathname: '/tests', params: { tab: 'radiology' } })} />
                  <ServiceTile icon="box" title="باقات" sub="تحاليل مجمّعة بخصم" onPress={() => router.push({ pathname: '/tests', params: { tab: 'packages' } })} />
                </Row>
                <PrescriptionCard />
              </Section>

              <Section title="متابعة العيلة" more={next ? () => router.push('/family') : undefined}>
                {next ? (
                  <CheckupCard c={next} test={tests.find((t) => t.id === next.test_id)} />
                ) : (
                  <LinkCard icon="bell" title="تابع تحاليل العيلة الدورية" sub="سكر، كلى، فيتامين د… ونفكّرك قبل المعاد بأسبوع." onPress={() => router.push('/family')} />
                )}
              </Section>

              {packages.length > 0 ? (
                <Section title="باقات بتوفّر أكتر" more={() => router.push({ pathname: '/tests', params: { tab: 'packages' } })}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
                    {packages.map((p) => (
                      <PackageCard key={p.id} p={p} />
                    ))}
                  </ScrollView>
                </Section>
              ) : null}

              {popular.length > 0 ? (
                <Section title="الأكتر طلبًا" more={() => router.push('/tests')}>
                  {popular.map((t) => (
                    <TestRow key={t.id} t={t} picked={picked.includes(t.id)} onToggle={() => cart.toggle(t.id)} />
                  ))}
                </Section>
              ) : null}

              <View style={{ gap: 4, alignItems: 'center' }}>
                {isDemo ? <Txt variant="small" style={{ textAlign: 'center' }}>الأسعار هنا مجرد مثال توضيحي</Txt> : null}
                <WhatsAppLink label="عندك سؤال؟ كلّمنا على واتساب" text="أهلًا لابي، عندي سؤال:" />
              </View>
            </>
          )}
        </View>
      </Screen>
      <BottomNav />
    </View>
  );
}

/** A titled block of the home screen; «الكل» on the other side when there's a full list to open. */
function Section({ title, more, children }: { title: string; more?: () => void; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="heading">{title}</Txt>
        {more ? (
          <Pressable accessibilityRole="link" accessibilityLabel={`${title}: الكل`} onPress={more} hitSlop={10}>
            <Txt variant="small" style={{ color: colors.mintText, fontFamily: fonts.bodyMedium }}>الكل</Txt>
          </Pressable>
        ) : null}
      </Row>
      {children}
    </View>
  );
}

/** One of the three equal shortcuts (tests, scans, packages). */
function ServiceTile({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}، ${sub}`}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 22, backgroundColor: colors.card, opacity: pressed ? 0.9 : 1 })}>
      <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={21} color={colors.mint} strokeWidth={1.8} />
      </View>
      <View style={{ alignItems: 'center' }}>
        <Txt variant="bodyBold" style={{ fontSize: 13.5, textAlign: 'center' }}>{title}</Txt>
        <Txt variant="small" numberOfLines={2} style={{ fontSize: 10.5, lineHeight: 15, textAlign: 'center' }}>{sub}</Txt>
      </View>
    </Pressable>
  );
}

/** The one place on the home screen to send a prescription photo. */
function PrescriptionCard() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="عندك روشتة؟ صوّرها"
      onPress={() => router.push('/prescription')}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: colors.ink, borderRadius: 22, opacity: pressed ? 0.92 : 1 })}>
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="camera" size={20} color="#fff" strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyBold" style={{ color: '#fff' }}>عندك روشتة؟</Txt>
        <Txt variant="small" style={{ color: colors.onInkMuted }}>صوّرها، وإحنا نقولك التحاليل اللي فيها وفين أرخص.</Txt>
      </View>
      <View style={{ height: 34, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
        <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 12 }}>صوّر</Txt>
      </View>
    </Pressable>
  );
}

/** White row card: icon, title and one line, chevron. */
function LinkCard({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: colors.card, borderRadius: 22, opacity: pressed ? 0.9 : 1 })}>
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={colors.mint} strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyBold">{title}</Txt>
        <Txt variant="small">{sub}</Txt>
      </View>
      <Icon name="chevron" size={18} color={colors.muted} />
    </Pressable>
  );
}

function CheckupCard({ c, test }: { c: Checkup; test?: Test }) {
  const days = daysUntil(c.next_due_on);
  const total = c.every_months * 30.4;
  const overdue = days < 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 22, padding: 14 }}>
      <Ring
        size={56}
        stroke={6}
        progress={overdue ? 1 : 1 - days / total}
        value={overdue ? '!' : arNum(days)}
        unit={overdue ? 'متأخر' : 'يوم'}
        color={overdue ? colors.danger : colors.mint}
        track={overdue ? colors.dangerSoft : colors.mintSoft}
      />
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="small" style={{ color: colors.mintText, fontFamily: fonts.bodyBold }}>{c.is_self ? 'ليك' : c.member_name}</Txt>
        <Txt variant="heading" numberOfLines={1}>{c.test_name}</Txt>
        <Txt variant="small" numberOfLines={2}>{overdue ? dueLabel(days) : `المعاد ${dateAr(c.next_due_on)}`} · {everyLabel(c.every_months)}</Txt>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`احجز ${c.test_name}`}
        onPress={() => {
          cart.set([c.test_id]);
          router.push({ pathname: '/compare', params: { tests: c.test_id } });
        }}
        style={({ pressed }) => ({ height: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
        <Txt style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 12 }}>{test?.from_egp ? 'احجز' : 'قارن'}</Txt>
      </Pressable>
    </View>
  );
}

function PackageCard({ p }: { p: Package }) {
  const pct = p.from_egp ? savePct(p.from_egp, p.from_list_egp) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.name_ar}، ${p.test_ids.length} تحاليل`}
      onPress={() => {
        cart.set(p.test_ids);
        router.push({ pathname: '/compare', params: { tests: p.test_ids.join(',') } });
      }}
      style={({ pressed }) => ({ width: 200, backgroundColor: colors.card, borderRadius: 22, padding: 14, gap: 8, opacity: pressed ? 0.9 : 1 })}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="box" size={17} color={colors.ink} strokeWidth={1.8} />
        </View>
        {pct ? <Badge tone="glow" label={`وفّر ${arNum(pct)}٪`} /> : null}
      </Row>
      <View>
        <Txt variant="bodyBold" numberOfLines={1}>{p.name_ar}</Txt>
        <Txt variant="small" numberOfLines={1}>{arNum(p.test_ids.length)} تحاليل · {p.desc_ar}</Txt>
      </View>
      <Row gap={6} style={{ alignItems: 'baseline' }}>
        {p.from_egp ? <Txt variant="price">{egp(p.from_egp)}</Txt> : <Txt variant="small">قريب</Txt>}
        {p.from_list_egp ? <Txt variant="small" style={{ textDecorationLine: 'line-through' }}>{egp(p.from_list_egp)}</Txt> : null}
      </Row>
    </Pressable>
  );
}
