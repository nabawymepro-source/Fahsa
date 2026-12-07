import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { CartBar } from '@/components/cart-bar';
import { Icon } from '@/components/icons';
import { TestRow } from '@/components/test-row';
import { BackHeader, Badge, ErrorNote, Row, Screen, Segmented, Txt } from '@/components/ui';
import { listPackages, listTests } from '@/lib/api';
import { cart, useCart } from '@/lib/cart';
import { arNum, egp, savePct } from '@/lib/format';
import type { Package, Test } from '@/lib/types';
import { colors, fonts, shadow } from '@/theme';

type Tab = 'lab' | 'radiology' | 'packages';
const TABS: { key: Tab; label: string }[] = [
  { key: 'lab', label: 'تحاليل' },
  { key: 'radiology', label: 'أشعة' },
  { key: 'packages', label: 'باقات' },
];

/** Every test, scan and package, with search; picking adds to the shared basket. */
export default function TestsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.key === params.tab) ? (params.tab as Tab) : 'lab');
  const picked = useCart();
  const [tests, setTests] = useState<Test[] | null>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (TABS.some((t) => t.key === params.tab)) setTab(params.tab as Tab);
  }, [params.tab]);

  useEffect(() => {
    listTests()
      .then((ts) => {
        setTests(ts);
        return listPackages(ts).then(setPackages);
      })
      .catch((e) => setError(e.message));
  }, []);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (tests ?? [])
      .filter((t) => t.kind === tab)
      .filter((t) => !term || t.name_ar.includes(term) || (t.name_en ?? '').toLowerCase().includes(term) || t.code.toLowerCase().includes(term))
      .sort((a, b) => Number(b.popular) - Number(a.popular));
  }, [tests, tab, q]);

  const names = new Map((tests ?? []).map((t) => [t.id, t.name_ar]));

  return (
    <Screen footer={<CartBar tests={tests ?? []} />}>
      <BackHeader title="اختار اللي محتاجه" subtitle="الأسعار «من» أرخص معمل في منطقتك" />
      <Segmented options={TABS} value={tab} onChange={setTab} />

      {tab !== 'packages' ? (
        <View style={[{ height: 48, borderRadius: 999, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 }, shadow(1)]}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            maxFontSizeMultiplier={1.15}
            accessibilityLabel={tab === 'lab' ? 'دوّر على تحليل' : 'دوّر على أشعة'}
            placeholder={tab === 'lab' ? 'دوّر على تحليل' : 'دوّر على أشعة'}
            placeholderTextColor={colors.muted}
            value={q}
            onChangeText={setQ}
            style={{ flex: 1, fontFamily: fonts.body, fontSize: 12.5, color: colors.ink, textAlign: 'right' }}
          />
        </View>
      ) : null}

      {error ? <ErrorNote message={error} /> : null}
      {!tests && !error ? <ActivityIndicator color={colors.mint} style={{ marginTop: 40 }} /> : null}

      {tab === 'packages' ? (
        packages.length ? (
          packages.map((p) => {
            const pct = p.from_egp ? savePct(p.from_egp, p.from_list_egp) : null;
            const all = p.test_ids.every((id) => picked.includes(id));
            return (
              <View key={p.id} style={{ backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 10 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="heading">{p.name_ar}</Txt>
                    <Txt variant="small">{p.desc_ar}</Txt>
                  </View>
                  {pct ? <Badge tone="glow" label={`وفّر ${arNum(pct)}٪`} /> : null}
                </Row>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {p.test_ids.map((id) => (
                    <View key={id} style={{ backgroundColor: colors.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Txt variant="small" style={{ color: colors.ink2 }}>{names.get(id) ?? ''}</Txt>
                    </View>
                  ))}
                </View>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={6} style={{ alignItems: 'baseline' }}>
                    {p.from_egp ? <Txt variant="price">{egp(p.from_egp)}</Txt> : <Txt variant="small">قريب في المعامل</Txt>}
                    {p.from_list_egp ? <Txt variant="small" style={{ textDecorationLine: 'line-through' }}>{egp(p.from_list_egp)}</Txt> : null}
                  </Row>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`قارن أسعار ${p.name_ar}`}
                    onPress={() => {
                      cart.set(all ? p.test_ids : [...picked, ...p.test_ids]);
                      router.push({ pathname: '/compare', params: { tests: cart.get().join(',') } });
                    }}
                    style={({ pressed }) => ({ height: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: colors.ink, justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
                    <Txt style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 12 }}>قارن الأسعار</Txt>
                  </Pressable>
                </Row>
              </View>
            );
          })
        ) : tests ? (
          <Txt variant="small">مفيش باقات دلوقتي.</Txt>
        ) : null
      ) : (
        <>
          {shown.map((t) => (
            <TestRow key={t.id} t={t} picked={picked.includes(t.id)} onToggle={() => cart.toggle(t.id)} />
          ))}
          {tests && shown.length === 0 ? (
            <Txt variant="small">ملقيناش «{q}». جرّب اسم تاني، أو صوّر الروشتة وإحنا ندوّر لك.</Txt>
          ) : null}
        </>
      )}
    </Screen>
  );
}
