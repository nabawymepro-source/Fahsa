import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackHeader, Button, Card, ErrorNote, Footer, Row, Screen, Txt } from '@/components/ui';
import { getLabQuote } from '@/lib/api';
import { arNum, egp, resultTime } from '@/lib/format';
import { colors } from '@/theme';

type Quote = Awaited<ReturnType<typeof getLabQuote>>;

export default function LabScreen() {
  const { id, tests = '' } = useLocalSearchParams<{ id: string; tests: string }>();
  const testIds = useMemo(() => tests.split(',').filter(Boolean), [tests]);
  const [data, setData] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLabQuote(id, testIds).then(setData).catch((e) => setError(e.message));
  }, [id, testIds]);

  const total = data?.items.reduce((a, i) => a + i.price_egp, 0) ?? 0;
  const preps = [...new Set((data?.items ?? []).map((i) => i.prep_ar).filter(Boolean))] as string[];
  const steps = [...preps, 'هات البطاقة الشخصية، أو شهادة الميلاد لو الفحص لطفل.', 'النتيجة هتوصلك على التطبيق، ومعاها رسالة.'];

  return (
    <Screen
      footer={
        data ? (
          <Footer>
            <View>
              <Txt variant="small">الإجمالي النهائي</Txt>
              <Txt variant="price" style={{ fontSize: 22 }}>{egp(total)}</Txt>
            </View>
            <Button style={{ flex: 1 }} label="احجز هنا" onPress={() => router.push({ pathname: '/checkout', params: { lab: id, tests } })} />
          </Footer>
        ) : undefined
      }>
      <BackHeader title={data?.lab.name_ar ?? 'المعمل'} subtitle={data?.lab.address_ar ?? undefined} />
      {error ? <ErrorNote message={error} /> : null}
      {!data && !error ? <ActivityIndicator color={colors.mintText} /> : null}
      {data ? (
        <>
          <Row gap={8}>
            <Stat label="مفتوح" value={data.lab.hours_ar ?? '—'} />
            <Stat label="زيارة منزلية" value={data.lab.home_visit ? 'متاحة' : 'لأ'} />
          </Row>
          <Card>
            <Txt variant="label">اللي هتعمله هنا</Txt>
            {data.items.map((i) => (
              <Row key={i.test_id} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyBold">{i.name_ar}</Txt>
                  <Txt variant="small">النتيجة {resultTime(i.result_hours)}</Txt>
                </View>
                <Txt variant="heading">{egp(i.price_egp)}</Txt>
              </Row>
            ))}
          </Card>
          <Txt variant="label">قبل ما تروح</Txt>
          {steps.map((s, n) => (
            <Row key={s} style={{ alignItems: 'flex-start' }} gap={10}>
              <View style={{ width: 28, height: 28, borderRadius: 10, backgroundColor: colors.apricotSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Txt variant="label">{arNum(n + 1)}</Txt>
              </View>
              <Txt style={{ flex: 1 }}>{s}</Txt>
            </Row>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 12 }}>
      <Txt variant="small">{label}</Txt>
      <Txt variant="bodyBold">{value}</Txt>
    </View>
  );
}
