import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { BackHeader, Badge, Button, Chip, ErrorNote, Footer, Row, Screen, Txt } from '@/components/ui';
import { AREA_NAME, compareLabs, listTests } from '@/lib/api';
import { arNum, egp, resultTime } from '@/lib/format';
import { isDemo } from '@/lib/supabase';
import type { LabQuote } from '@/lib/types';
import { colors } from '@/theme';

type Sort = 'cheapest' | 'fastest';

export default function CompareScreen() {
  const { tests = '' } = useLocalSearchParams<{ tests: string }>();
  const testIds = useMemo(() => tests.split(',').filter(Boolean), [tests]);
  const [quotes, setQuotes] = useState<LabQuote[] | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('cheapest');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    compareLabs(testIds)
      .then((q) => {
        setQuotes(q);
        setSelected(q[0]?.lab_id ?? null);
      })
      .catch((e) => setError(e.message));
    listTests().then((all) => setTitle(all.filter((t) => testIds.includes(t.id)).map((t) => t.name_ar).join(' + ')));
  }, [testIds]);

  const sorted = useMemo(() => {
    if (!quotes) return [];
    return [...quotes].sort((a, b) => (sort === 'cheapest' ? a.total_egp - b.total_egp : a.result_hours - b.result_hours));
  }, [quotes, sort]);

  const cheapest = quotes?.length ? Math.min(...quotes.map((q) => q.total_egp)) : 0;
  const priciest = quotes?.length ? Math.max(...quotes.map((q) => q.total_egp)) : 0;
  const chosen = sorted.find((q) => q.lab_id === selected);
  const saving = chosen ? priciest - chosen.total_egp : 0;

  return (
    <Screen
      footer={
        chosen ? (
          <Footer>
            {saving > 0 ? (
              <View>
                <Txt variant="small">هتوفّر</Txt>
                <Txt variant="heading" style={{ color: colors.mintText }}>{egp(saving)}</Txt>
              </View>
            ) : null}
            <Button
              style={{ flex: 1 }}
              label={`احجز وادفع ${egp(chosen.total_egp)}`}
              onPress={() => router.push({ pathname: '/checkout', params: { lab: chosen.lab_id, tests } })}
            />
          </Footer>
        ) : undefined
      }>
      <BackHeader title={title || 'المقارنة'} subtitle={quotes ? `${quotes.length} معامل في ${AREA_NAME} · كل الأسعار نهائية` : undefined} />

      <Row>
        <Chip label="الأرخص" selected={sort === 'cheapest'} onPress={() => setSort('cheapest')} />
        <Chip label="الأسرع" selected={sort === 'fastest'} onPress={() => setSort('fastest')} />
      </Row>

      {error ? <ErrorNote message={error} /> : null}
      {!quotes && !error ? <ActivityIndicator color={colors.mintText} style={{ marginTop: 40 }} /> : null}

      {quotes && quotes.length === 0 ? (
        <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 18, alignItems: 'center', gap: 8 }}>
          <Txt variant="heading" style={{ textAlign: 'center' }}>مفيش معمل بيعمل كل دول مع بعض</Txt>
          <Txt variant="small" style={{ textAlign: 'center' }}>جرّب تشيل تحليل، أو احجز كل واحد في معمل لوحده.</Txt>
          <Button kind="ghost" label="ارجع عدّل الاختيار" onPress={() => router.back()} />
        </View>
      ) : null}

      {sorted.map((q) => {
        const on = q.lab_id === selected;
        return (
          <Pressable
            key={q.lab_id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => setSelected(q.lab_id)}
            onLongPress={() => router.push({ pathname: '/lab/[id]', params: { id: q.lab_id, tests } })}
            style={{ backgroundColor: colors.card, borderRadius: 20, padding: 14, gap: 8, borderWidth: on ? 2 : 1, borderColor: on ? colors.mint : colors.line }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt variant="heading">{q.name_ar}</Txt>
                <Txt variant="small">
                  {q.avg_stars ? <Txt variant="small" style={{ color: colors.apricot }}>★ {arNum(q.avg_stars.toFixed(1))} ({arNum(q.reviews ?? 0)}) · </Txt> : null}
                  {q.hours_ar ? `مفتوح ${q.hours_ar}` : ''}{q.home_visit ? ' · زيارة منزلية' : ''}
                </Txt>
              </View>
              {q.total_egp === cheapest ? <Badge label="الأوفر" /> : null}
            </Row>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <Txt variant={on ? 'priceLg' : 'price'}>{egp(q.total_egp)}</Txt>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt variant="small">النتيجة</Txt>
                <Txt variant="bodyBold">{resultTime(q.result_hours)}</Txt>
              </View>
            </Row>
            <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/lab/[id]', params: { id: q.lab_id, tests } })}>
              <Txt variant="small" style={{ color: colors.mintText, fontFamily: undefined }}>تفاصيل المعمل ←</Txt>
            </Pressable>
          </Pressable>
        );
      })}
      {isDemo && quotes?.length ? <Txt variant="small" style={{ textAlign: 'center' }}>الأسماء والأسعار هنا مجرد مثال توضيحي</Txt> : null}
    </Screen>
  );
}
