import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, View } from 'react-native';

import { BottomNav } from '@/components/bottom-nav';
import { Icon } from '@/components/icons';
import { Ring } from '@/components/ring';
import { Badge, Button, ErrorNote, IconButton, Row, Screen, Txt } from '@/components/ui';
import { deleteCheckup, listCheckups, listMembers, listResults, resultUrl } from '@/lib/api';
import { cart } from '@/lib/cart';
import { syncCheckupAlerts } from '@/lib/checkup-alerts';
import { arNum, dateAr, daysUntil, dueLabel, everyLabel } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Checkup, Member, ResultItem } from '@/lib/types';
import { colors, fonts } from '@/theme';

const AVATAR_BG = [colors.mintSoft, colors.apricotSoft, '#EDE7FF', colors.successSoft];

/** Share of the period that has passed (0..1), for the progress ring and bars. */
const passed = (c: Checkup) => {
  const left = daysUntil(c.next_due_on);
  return left <= 0 ? 1 : 1 - left / (c.every_months * 30.4);
};

export default function FamilyScreen() {
  const { signedIn, signOut } = useSession();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [results, setResults] = useState<ResultItem[]>([]);
  const [checkups, setCheckups] = useState<Checkup[]>([]);
  const [who, setWho] = useState<string | 'all'>('all');
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      listMembers().then(setMembers).catch((e) => setError(e.message));
      listResults().then(setResults).catch((e) => setError(e.message));
      listCheckups()
        .then((cs) => {
          setCheckups(cs);
          syncCheckupAlerts(cs);
        })
        .catch((e) => setError(e.message));
    }, [signedIn]),
  );

  const nameOf = (id: string) => {
    const m = members?.find((x) => x.id === id);
    return !m ? '' : m.relation === 'self' ? 'أنا' : m.full_name;
  };
  const shown = who === 'all' ? results : results.filter((r) => r.member_id === who);
  const mine = who === 'all' ? checkups : checkups.filter((c) => c.member_id === who);
  const next = mine[0];

  async function open(r: ResultItem, share: boolean) {
    setOpening(r.id);
    setError(null);
    try {
      const url = await resultUrl(r.file_path);
      if (share) await Share.share({ message: `نتيجة ${r.tests.join(' + ')} (${nameOf(r.member_id)}): ${url}` });
      else await Linking.openURL(url);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setOpening(null);
    }
  }

  async function remove(id: string) {
    setConfirm(null);
    try {
      await deleteCheckup(id);
      const cs = checkups.filter((c) => c.id !== id);
      setCheckups(cs);
      syncCheckupAlerts(cs);
    } catch (e: any) {
      setError(e.message);
    }
  }

  function book(c: Checkup) {
    cart.set([c.test_id]);
    router.push({ pathname: '/compare', params: { tests: c.test_id } });
  }

  const addCheckup = () => router.push({ pathname: '/family/checkup', params: who === 'all' ? {} : { member: who } });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Txt variant="title">ملف العيلة</Txt>
            <Txt variant="small">النتايج والمتابعة الدورية للعيلة كلها</Txt>
          </View>
          {signedIn ? (
            <IconButton label="إضافة فرد" dark onPress={() => router.push('/family/add')}>
              <Icon name="plus" size={20} color="#fff" strokeWidth={2.2} />
            </IconButton>
          ) : null}
        </Row>

        {!signedIn ? (
          <View style={{ backgroundColor: colors.ink, borderRadius: 28, padding: 18, gap: 12 }}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="bell" size={22} color="#fff" strokeWidth={1.8} />
            </View>
            <Txt variant="heading" style={{ color: '#fff' }}>نتايج العيلة ومواعيد تحاليلها في مكان واحد</Txt>
            <Txt variant="small" style={{ color: colors.onInkMuted }}>ليك، ولأهلك، ولأولادك. وهنفكّرك بمعاد السكر التراكمي وفيتامين د وغيرهم قبلها بأسبوع.</Txt>
            <Button kind="light" label="سجّل برقم الموبايل" onPress={() => router.push({ pathname: '/login', params: { next: '/family' } })} />
          </View>
        ) : null}
        {error ? <ErrorNote message={error} /> : null}

        {members ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 20 }}>
            <MemberPill label="الكل" initial="★" bg={colors.card} selected={who === 'all'} onPress={() => setWho('all')} />
            {members.map((m, i) => (
              <MemberPill
                key={m.id}
                label={m.relation === 'self' ? 'أنا' : m.full_name}
                initial={m.full_name.trim().charAt(0) || '؟'}
                bg={AVATAR_BG[i % AVATAR_BG.length]}
                selected={who === m.id}
                onPress={() => setWho(m.id)}
              />
            ))}
          </ScrollView>
        ) : null}

        {signedIn && next ? (
          <View style={{ backgroundColor: colors.ink, borderRadius: 28, padding: 16, gap: 14 }}>
            <Row gap={14}>
              <Ring
                size={84}
                progress={passed(next)}
                value={daysUntil(next.next_due_on) < 0 ? '!' : arNum(daysUntil(next.next_due_on))}
                unit={daysUntil(next.next_due_on) < 0 ? 'متأخر' : 'يوم'}
                color={colors.mint}
                track={colors.inkSurface}
                textColor="#fff"
                unitColor={colors.onInkMuted}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="small" style={{ color: colors.mintGlow, fontFamily: fonts.bodyBold }}>المعاد الجاي · {next.is_self ? 'ليك' : next.member_name}</Txt>
                <Txt variant="heading" style={{ color: '#fff' }} numberOfLines={2}>{next.test_name}</Txt>
                <Txt variant="small" style={{ color: colors.onInkMuted }}>{dateAr(next.next_due_on)} · {everyLabel(next.every_months)}</Txt>
              </View>
            </Row>
            <Button kind="light" label="احجزه بأرخص سعر" onPress={() => book(next)} />
          </View>
        ) : null}

        {signedIn ? (
          <>
            <Row style={{ justifyContent: 'space-between', marginTop: 2 }}>
              <Txt variant="heading">متابعة دورية</Txt>
              <Pressable accessibilityRole="button" onPress={addCheckup} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="plus" size={14} color={colors.mintText} strokeWidth={2.4} />
                <Txt variant="small" style={{ color: colors.mintText, fontFamily: fonts.bodyBold }}>ضيف متابعة</Txt>
              </Pressable>
            </Row>
            {mine.length === 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={addCheckup}
                style={({ pressed }) => ({ backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 6, opacity: pressed ? 0.9 : 1 })}>
                <Row gap={10}>
                  <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="calendar" size={19} color={colors.mint} strokeWidth={1.8} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyBold">في تحليل بيتكرر؟</Txt>
                    <Txt variant="small">زي السكر التراكمي كل ٣ شهور. ضيفه ونفكّرك قبل المعاد بأسبوع.</Txt>
                  </View>
                </Row>
              </Pressable>
            ) : null}
            {mine.map((c) => {
              const days = daysUntil(c.next_due_on);
              const tone = days < 0 ? 'danger' : days <= 30 ? 'apricot' : 'neutral';
              const bar = days < 0 ? colors.danger : days <= 30 ? colors.mint : colors.ink;
              return (
                <View key={c.id} style={{ backgroundColor: colors.card, borderRadius: 22, padding: 14, gap: 10 }}>
                  <Row style={{ alignItems: 'flex-start' }} gap={10}>
                    <View style={{ flex: 1 }}>
                      <Txt variant="bodyBold">{c.test_name}</Txt>
                      <Txt variant="small">{c.is_self ? 'ليك' : c.member_name} · {everyLabel(c.every_months)} · آخر مرة {dateAr(c.last_done_on)}</Txt>
                    </View>
                    <Badge tone={tone} label={dueLabel(days)} />
                  </Row>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.max(4, passed(c) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: bar }} />
                  </View>
                  {confirm === c.id ? (
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Txt variant="small" style={{ color: colors.ink }}>تمسح المتابعة دي؟</Txt>
                      <Row gap={6}>
                        <SmallBtn label="لأ" onPress={() => setConfirm(null)} />
                        <SmallBtn label="أيوه، امسح" danger onPress={() => remove(c.id)} />
                      </Row>
                    </Row>
                  ) : (
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`امسح متابعة ${c.test_name}`} onPress={() => setConfirm(c.id)} hitSlop={8} style={{ padding: 4 }}>
                        <Icon name="trash" size={17} color={colors.muted} strokeWidth={1.8} />
                      </Pressable>
                      <SmallBtn label="احجز" dark onPress={() => book(c)} />
                    </Row>
                  )}
                </View>
              );
            })}
          </>
        ) : null}

        {signedIn ? <Txt variant="heading" style={{ marginTop: 4 }}>النتايج</Txt> : null}
        {signedIn && shown.length === 0 ? (
          <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 4 }}>
            <Txt variant="bodyBold">لسه مفيش نتايج هنا</Txt>
            <Txt variant="small">أول ما المعمل يرفع النتيجة، هتظهر هنا ويوصلك إشعار.</Txt>
          </View>
        ) : null}

        {shown.map((r) => (
          <View key={r.id} style={{ backgroundColor: colors.card, borderRadius: 22, padding: 14, gap: 10 }}>
            <Row style={{ alignItems: 'flex-start' }} gap={10}>
              <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="doc" size={19} color={colors.ink} strokeWidth={1.8} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyBold">{r.tests.join(' + ')}</Txt>
                <Txt variant="small">{nameOf(r.member_id)} · {r.lab_name} · {dateAr(r.created_at)}</Txt>
              </View>
              <Badge tone="neutral" label="PDF" />
            </Row>
            <Row>
              <Button kind="ghost" style={{ flex: 1, height: 44 }} label="افتح" loading={opening === r.id} onPress={() => open(r, false)} />
              <Button style={{ flex: 1, height: 44 }} label="ابعت للدكتور" onPress={() => open(r, true)} />
            </Row>
          </View>
        ))}
        {signedIn && results.length > 0 ? <Txt variant="small">لابي مش بيشخّص. اعرض النتيجة على دكتورك.</Txt> : null}

        {signedIn ? <Button kind="ghost" label="تسجيل خروج" onPress={signOut} style={{ marginTop: 8 }} /> : null}
      </Screen>
      <BottomNav />
    </View>
  );
}

function SmallBtn({ label, onPress, dark, danger }: { label: string; onPress: () => void; dark?: boolean; danger?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 999,
        justifyContent: 'center',
        backgroundColor: dark ? colors.ink : danger ? colors.dangerSoft : colors.bg,
        opacity: pressed ? 0.85 : 1,
      })}>
      <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: dark ? '#fff' : danger ? colors.danger : colors.ink }}>{label}</Txt>
    </Pressable>
  );
}

function MemberPill({ label, initial, bg, selected, onPress }: { label: string; initial: string; bg: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={{ alignItems: 'center', gap: 6, width: 60 }}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: selected ? colors.ink : 'transparent' }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 18, textAlign: 'center' }}>{initial}</Txt>
      </View>
      <Txt variant="small" numberOfLines={1} style={{ color: colors.ink, textAlign: 'center', fontFamily: selected ? fonts.bodyBold : fonts.body }}>{label}</Txt>
    </Pressable>
  );
}
