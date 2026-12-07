import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/icons';
import { BackHeader, Badge, Button, ErrorNote, Footer, Row, Screen, Segmented, Txt } from '@/components/ui';
import { AREA_NAME, compareLabs, listTests } from '@/lib/api';
import { cart } from '@/lib/cart';
import { arNum, egp, resultTime, savePct } from '@/lib/format';
import { distanceKm, getMyLocation, kmLabel, type Coords } from '@/lib/location';
import { isDemo } from '@/lib/supabase';
import type { LabQuote, Test } from '@/lib/types';
import { colors, fonts } from '@/theme';

type Sort = 'cheapest' | 'rating' | 'nearest' | 'fastest';
const SORTS: { key: Sort; label: string }[] = [
  { key: 'cheapest', label: 'الأرخص' },
  { key: 'rating', label: 'التقييم' },
  { key: 'nearest', label: 'الأقرب' },
  { key: 'fastest', label: 'الأسرع' },
];

export default function CompareScreen() {
  const { tests = '' } = useLocalSearchParams<{ tests: string }>();
  const testIds = useMemo(() => tests.split(',').filter(Boolean), [tests]);
  const [quotes, setQuotes] = useState<LabQuote[] | null>(null);
  const [all, setAll] = useState<Test[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('cheapest');
  const [selected, setSelected] = useState<string | null>(null);
  const [me, setMe] = useState<Coords | null>(null);

  useEffect(() => {
    cart.set(testIds);
    setQuotes(null);
    compareLabs(testIds)
      .then((q) => {
        setQuotes(q);
        setSelected(q[0]?.lab_id ?? null);
      })
      .catch((e) => setError(e.message));
    listTests().then(setAll).catch(() => {});
    // Distances only when the customer already allowed location; never prompt on open.
    if (Platform.OS !== 'web') getMyLocation({ ask: false }).then(setMe);
  }, [testIds]);

  const dist = (q: LabQuote) => (me && q.lat != null && q.lng != null ? distanceKm(me, { lat: q.lat, lng: q.lng }) : null);

  async function pickSort(k: Sort) {
    setNote(null);
    setSort(k);
    if (k !== 'nearest') return;
    const pos = me ?? (await getMyLocation({ ask: true }));
    if (!pos) setNote('مقدرناش نعرف مكانك، فرتّبنا من الأرخص. تقدر تفتح الموقع من إعدادات الموبايل.');
    else if (!quotes?.some((q) => q.lat != null)) setNote('المعامل لسه مضافش أماكنها على الخريطة، فرتّبنا من الأرخص.');
    setMe(pos);
  }

  const sorted = useMemo(() => {
    if (!quotes) return [];
    const by: Record<Sort, (a: LabQuote, b: LabQuote) => number> = {
      cheapest: (a, b) => a.total_egp - b.total_egp,
      fastest: (a, b) => a.result_hours - b.result_hours || a.total_egp - b.total_egp,
      rating: (a, b) => (b.avg_stars ?? 0) - (a.avg_stars ?? 0) || (b.reviews ?? 0) - (a.reviews ?? 0) || a.total_egp - b.total_egp,
      nearest: (a, b) => (dist(a) ?? 1e9) - (dist(b) ?? 1e9) || a.total_egp - b.total_egp,
    };
    return [...quotes].sort(by[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes, sort, me]);

  const cheapest = quotes?.length ? Math.min(...quotes.map((q) => q.total_egp)) : 0;
  const priciest = quotes?.length ? Math.max(...quotes.map((q) => q.total_egp)) : 0;
  const chosen = sorted.find((q) => q.lab_id === selected);
  const saving = chosen ? Math.max((chosen.list_total_egp ?? 0) - chosen.total_egp, priciest - chosen.total_egp) : 0;
  const picked = all.filter((t) => testIds.includes(t.id));

  function remove(id: string) {
    const next = testIds.filter((x) => x !== id);
    if (next.length === 0) {
      cart.clear();
      router.back();
      return;
    }
    router.setParams({ tests: next.join(',') });
  }

  return (
    <Screen
      footer={
        chosen ? (
          <Footer>
            <View style={{ flex: 1 }}>
              {saving > 0 ? (
                <>
                  <Txt variant="small">هتوفّر</Txt>
                  <Txt variant="heading" style={{ color: colors.success }}>{egp(saving)}</Txt>
                </>
              ) : (
                <>
                  <Txt variant="small">الإجمالي</Txt>
                  <Txt variant="heading">{egp(chosen.total_egp)}</Txt>
                </>
              )}
            </View>
            <Button
              label={`احجز في ${chosen.name_ar.split(' ').slice(0, 2).join(' ')}`}
              onPress={() => router.push({ pathname: '/checkout', params: { lab: chosen.lab_id, tests } })}
            />
          </Footer>
        ) : undefined
      }>
      <BackHeader title="قارن الأسعار" subtitle={quotes ? `${arNum(quotes.length)} معامل في ${AREA_NAME} · الأسعار نهائية` : AREA_NAME} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 20 }}>
        {picked.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            accessibilityLabel={`شيل ${t.name_ar}`}
            onPress={() => remove(t.id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.ink }}>
            <Txt style={{ color: '#fff', fontFamily: fonts.bodyMedium, fontSize: 11.5 }}>{t.name_ar}</Txt>
            <Icon name="close" size={13} color={colors.onInkMuted} strokeWidth={2.4} />
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/tests')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.card }}>
          <Icon name="plus" size={13} color={colors.ink} strokeWidth={2.4} />
          <Txt style={{ fontFamily: fonts.bodyMedium, fontSize: 11.5 }}>ضيف تحليل</Txt>
        </Pressable>
      </ScrollView>

      <Segmented options={SORTS} value={sort} onChange={pickSort} />
      {note ? <Txt variant="small">{note}</Txt> : null}

      {error ? <ErrorNote message={error} /> : null}
      {!quotes && !error ? <ActivityIndicator color={colors.mint} style={{ marginTop: 40 }} /> : null}

      {quotes && quotes.length === 0 ? (
        <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 18, alignItems: 'center', gap: 8 }}>
          <Txt variant="heading" style={{ textAlign: 'center' }}>مفيش معمل بيعمل كل دول مع بعض</Txt>
          <Txt variant="small" style={{ textAlign: 'center' }}>شيل تحليل من فوق، أو احجز كل واحد في معمل لوحده.</Txt>
        </View>
      ) : null}

      {sorted.map((q) => (
        <LabCard
          key={q.lab_id}
          q={q}
          on={q.lab_id === selected}
          best={q.total_egp === cheapest && (quotes?.length ?? 0) > 1}
          km={dist(q)}
          onPick={() => setSelected(q.lab_id)}
          onOpen={() => router.push({ pathname: '/lab/[id]', params: { id: q.lab_id, tests } })}
        />
      ))}
      {isDemo && quotes?.length ? <Txt variant="small" style={{ textAlign: 'center' }}>الأسماء والأسعار هنا مجرد مثال توضيحي</Txt> : null}
    </Screen>
  );
}

function LabCard({ q, on, best, km, onPick, onOpen }: { q: LabQuote; on: boolean; best: boolean; km: number | null; onPick: () => void; onOpen: () => void }) {
  const pct = savePct(q.total_egp, q.list_total_egp);
  const scan = q.kind === 'radiology';
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${q.name_ar}، ${egp(q.total_egp)}`}
      onPress={onPick}
      style={{ backgroundColor: colors.card, borderRadius: 24, padding: 14, gap: 12, borderWidth: 2, borderColor: on ? colors.ink : colors.card }}>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: on ? colors.ink : colors.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={scan ? 'scan' : 'flask'} size={21} color={on ? '#fff' : colors.ink} strokeWidth={1.8} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Row gap={6}>
            <Txt variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>{q.name_ar}</Txt>
            {best ? <Badge tone="dark" label="الأوفر" /> : null}
          </Row>
          <Row gap={6}>
            {q.avg_stars ? (
              <Row gap={3}>
                <Icon name="star" size={12} color="#F5A524" />
                <Txt variant="small" style={{ color: colors.ink, fontFamily: fonts.bodyBold }}>{arNum(q.avg_stars.toFixed(1))}</Txt>
                <Txt variant="small">({arNum(q.reviews ?? 0)})</Txt>
              </Row>
            ) : (
              <Txt variant="small" style={{ color: colors.apricot, fontFamily: fonts.bodyMedium }}>جديد</Txt>
            )}
            {km != null ? <Txt variant="small">· {kmLabel(km)}</Txt> : null}
            {q.address_ar ? <Txt variant="small" numberOfLines={1} style={{ flexShrink: 1 }}>· {q.address_ar}</Txt> : null}
          </Row>
        </View>
      </Row>

      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Row gap={6} style={{ alignItems: 'baseline' }}>
            <Txt variant={on ? 'priceLg' : 'price'}>{egp(q.total_egp)}</Txt>
            {pct ? <Txt variant="small" style={{ textDecorationLine: 'line-through' }}>{egp(q.list_total_egp!)}</Txt> : null}
          </Row>
          {pct ? <Txt variant="small" style={{ color: colors.success, fontFamily: fonts.bodyBold }}>أقل {arNum(pct)}٪ من سعر المعمل العادي</Txt> : null}
        </View>
        <Pressable accessibilityRole="link" accessibilityLabel={`صفحة ${q.name_ar}`} onPress={onOpen} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.bg }}>
          <Txt style={{ fontFamily: fonts.bodyMedium, fontSize: 11.5 }}>صفحة المعمل</Txt>
          <Icon name="chevron" size={14} color={colors.ink} />
        </Pressable>
      </Row>

      <Row gap={14} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, flexWrap: 'wrap' }}>
        <Meta icon="clock" text={`النتيجة ${resultTime(q.result_hours)}`} />
        {q.hours_ar ? <Meta icon="sun" text={q.hours_ar} /> : null}
        {q.home_visit ? <Meta icon="home" text="زيارة منزلية" /> : null}
      </Row>
    </Pressable>
  );
}

function Meta({ icon, text }: { icon: 'clock' | 'sun' | 'home'; text: string }) {
  return (
    <Row gap={4}>
      <Icon name={icon} size={13} color={colors.muted} strokeWidth={2} />
      <Txt variant="small" style={{ color: colors.ink2 }}>{text}</Txt>
    </Row>
  );
}
