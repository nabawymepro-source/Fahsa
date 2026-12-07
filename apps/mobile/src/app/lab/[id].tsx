import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Share, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { BackHeader, Badge, Button, ErrorNote, Footer, Row, Screen, Txt } from '@/components/ui';
import { getLabQuote, labReviews } from '@/lib/api';
import { agoLabel, arNum, egp, resultTime } from '@/lib/format';
import { distanceKm, directionsUrl, getMyLocation, kmLabel } from '@/lib/location';
import type { Review } from '@/lib/types';
import { colors, fonts } from '@/theme';

type Quote = Awaited<ReturnType<typeof getLabQuote>>;

export default function LabScreen() {
  const { id, tests = '' } = useLocalSearchParams<{ id: string; tests: string }>();
  const testIds = useMemo(() => tests.split(',').filter(Boolean), [tests]);
  const [data, setData] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [breakdown, setBreakdown] = useState<Record<number, number>>({});
  const [km, setKm] = useState<number | null>(null);

  useEffect(() => {
    getLabQuote(id, testIds)
      .then((d) => {
        setData(d);
        const { lat, lng } = d.lab;
        if (Platform.OS !== 'web' && lat != null && lng != null) {
          getMyLocation({ ask: false }).then((me) => me && setKm(distanceKm(me, { lat, lng })));
        }
      })
      .catch((e) => setError(e.message));
    labReviews(id)
      .then((r) => {
        setReviews(r.reviews);
        setBreakdown(r.breakdown);
      })
      .catch(() => setReviews([]));
  }, [id, testIds]);

  const items = data?.items ?? [];
  const total = items.reduce((a, i) => a + i.price_egp, 0);
  const listTotal = items.reduce((a, i) => a + Math.max(i.list_price_egp ?? i.price_egp, i.price_egp), 0);
  const saved = listTotal - total;
  const slowest = items.length ? Math.max(...items.map((i) => i.result_hours)) : 0;
  const preps = [...new Set(items.map((i) => i.prep_ar).filter(Boolean))] as string[];
  const steps = [...preps, 'هات البطاقة الشخصية، أو شهادة الميلاد لو الفحص لطفل.', 'النتيجة هتوصلك على التطبيق، ومعاها رسالة.'];

  const count = Object.values(breakdown).reduce((a, n) => a + n, 0);
  const avg = count ? Object.entries(breakdown).reduce((a, [s, n]) => a + Number(s) * n, 0) / count : null;

  const lab = data?.lab;
  const scan = lab?.kind === 'radiology';

  async function share() {
    if (!lab) return;
    const msg = `${lab.name_ar}${lab.address_ar ? ` – ${lab.address_ar}` : ''}\nلقيته على لابي بسعر ${egp(total)}${saved > 0 ? ` بدل ${egp(listTotal)}` : ''}.`;
    await Share.share({ message: msg }).catch(() => {});
  }

  return (
    <Screen
      footer={
        items.length ? (
          <Footer>
            <View style={{ flex: 1 }}>
              <Txt variant="small">الإجمالي النهائي</Txt>
              <Row gap={6} style={{ alignItems: 'baseline' }}>
                <Txt variant="price">{egp(total)}</Txt>
                {saved > 0 ? <Txt variant="small" style={{ textDecorationLine: 'line-through' }}>{egp(listTotal)}</Txt> : null}
              </Row>
            </View>
            <Button label="احجز هنا" onPress={() => router.push({ pathname: '/checkout', params: { lab: id, tests } })} />
          </Footer>
        ) : undefined
      }>
      <BackHeader title={lab ? undefined : 'المعمل'} />
      {error ? <ErrorNote message={error} /> : null}
      {!data && !error ? <ActivityIndicator color={colors.mint} /> : null}

      {lab ? (
        <>
          <View style={{ backgroundColor: colors.ink, borderRadius: 28, padding: 18, gap: 14 }}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={scan ? 'scan' : 'flask'} size={25} color="#fff" strokeWidth={1.8} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="title" style={{ color: '#fff', fontSize: 18, lineHeight: 26 }}>{lab.name_ar}</Txt>
                <Txt variant="small" style={{ color: colors.onInkMuted }}>
                  {[lab.address_ar, km != null ? kmLabel(km) : null].filter(Boolean).join(' · ') || (scan ? 'مركز أشعة' : 'معمل تحاليل')}
                </Txt>
              </View>
            </Row>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {avg ? (
                <HeroChip>
                  <Icon name="star" size={12} color="#F5A524" />
                  <Txt style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 11 }}>{arNum(avg.toFixed(1))}</Txt>
                  <Txt style={{ color: colors.onInkMuted, fontSize: 11 }}>({arNum(count)})</Txt>
                </HeroChip>
              ) : (
                <HeroChip>
                  <Txt style={{ color: colors.mintGlow, fontFamily: fonts.bodyBold, fontSize: 11 }}>جديد على لابي</Txt>
                </HeroChip>
              )}
              {lab.home_visit ? (
                <HeroChip>
                  <Icon name="home" size={12} color={colors.onInkMuted} />
                  <Txt style={{ color: '#fff', fontSize: 11 }}>زيارة منزلية</Txt>
                </HeroChip>
              ) : null}
              <HeroChip>
                <Icon name="check" size={12} color={colors.mintGlow} strokeWidth={2.6} />
                <Txt style={{ color: '#fff', fontSize: 11 }}>أسعار نهائية</Txt>
              </HeroChip>
            </Row>
            <Row gap={8}>
              <Action icon="phone" label="اتصل" disabled={!lab.phone} onPress={() => lab.phone && Linking.openURL(`tel:${lab.phone}`)} />
              <Action icon="nav" label="الاتجاهات" onPress={() => Linking.openURL(directionsUrl(lab))} />
              <Action icon="share" label="شارك" onPress={share} />
            </Row>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Info icon="sun" label="مواعيد العمل" value={lab.hours_ar ?? 'اسأل المعمل'} />
            <Info icon="clock" label="النتيجة" value={slowest ? resultTime(slowest) : '—'} />
            <Info icon="home" label="زيارة منزلية" value={lab.home_visit ? 'متاحة' : 'مش متاحة'} />
            <Info icon="tag" label="الدفع" value="عربون بسيط، والباقي في المعمل" />
          </View>

          {items.length ? (
            <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 16, gap: 12 }}>
              <Txt variant="heading">اللي هتعمله هنا</Txt>
              {items.map((i) => (
                <Row key={i.test_id} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyBold">{i.name_ar}</Txt>
                    <Txt variant="small">النتيجة {resultTime(i.result_hours)}</Txt>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Txt variant="bodyBold">{egp(i.price_egp)}</Txt>
                    {i.list_price_egp && i.list_price_egp > i.price_egp ? (
                      <Txt variant="small" style={{ textDecorationLine: 'line-through' }}>{egp(i.list_price_egp)}</Txt>
                    ) : null}
                  </View>
                </Row>
              ))}
              <Row style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
                <Txt variant="bodyBold">الإجمالي</Txt>
                <Txt variant="price">{egp(total)}</Txt>
              </Row>
              {saved > 0 ? (
                <View style={{ backgroundColor: colors.successSoft, borderRadius: 14, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="tag" size={16} color={colors.success} />
                  <Txt variant="bodyBold" style={{ color: colors.success, flex: 1 }}>هتوفّر {egp(saved)} عن سعر المعمل العادي</Txt>
                </View>
              ) : null}
            </View>
          ) : null}

          <Txt variant="heading" style={{ marginTop: 4 }}>قبل ما تروح</Txt>
          <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 16, gap: 12 }}>
            {steps.map((s, n) => (
              <Row key={s} style={{ alignItems: 'flex-start' }} gap={10}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.mintText, textAlign: 'center' }}>{arNum(n + 1)}</Txt>
                </View>
                <Txt style={{ flex: 1, color: colors.ink2 }}>{s}</Txt>
              </Row>
            ))}
          </View>

          <Txt variant="heading" style={{ marginTop: 4 }}>آراء العملاء</Txt>
          {reviews === null ? <ActivityIndicator color={colors.mint} /> : <Reviews avg={avg} count={count} breakdown={breakdown} reviews={reviews} />}
        </>
      ) : null}
    </Screen>
  );
}

function HeroChip({ children }: { children: ReactNode }) {
  return (
    <Row gap={4} style={{ backgroundColor: colors.inkSurface, borderRadius: 999, paddingHorizontal: 10, height: 28 }}>
      {children}
    </Row>
  );
}

function Action({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 44,
        borderRadius: 999,
        backgroundColor: '#fff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
      })}>
      <Icon name={icon} size={16} color={colors.ink} strokeWidth={2} />
      <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 12 }}>{label}</Txt>
    </Pressable>
  );
}

function Info({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={{ width: '48%', flexGrow: 1, backgroundColor: colors.card, borderRadius: 20, padding: 13, gap: 6 }}>
      <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={16} color={colors.ink} strokeWidth={1.8} />
      </View>
      <View>
        <Txt variant="small">{label}</Txt>
        <Txt variant="bodyBold" numberOfLines={2}>{value}</Txt>
      </View>
    </View>
  );
}

function Reviews({ avg, count, breakdown, reviews }: { avg: number | null; count: number; breakdown: Record<number, number>; reviews: Review[] }) {
  if (!count || avg == null) {
    return (
      <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 16, alignItems: 'center', gap: 4 }}>
        <Txt variant="bodyBold" style={{ textAlign: 'center' }}>لسه مفيش تقييمات</Txt>
        <Txt variant="small" style={{ textAlign: 'center' }}>احجز هنا وكن أول واحد يقيّم المعمل بعد زيارته.</Txt>
      </View>
    );
  }
  return (
    <>
      <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 16, flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <View style={{ alignItems: 'center', minWidth: 72 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 38, textAlign: 'center' }}>{arNum(avg.toFixed(1))}</Txt>
          <Row gap={1}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Icon key={n} name="star" size={11} color={n <= Math.round(avg) ? '#F5A524' : colors.line} />
            ))}
          </Row>
          <Txt variant="small" style={{ textAlign: 'center' }}>{arNum(count)} تقييم</Txt>
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          {[5, 4, 3, 2, 1].map((s) => (
            <Row key={s} gap={6}>
              <Txt variant="small" style={{ width: 10, textAlign: 'center' }}>{arNum(s)}</Txt>
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: 'hidden' }}>
                <View style={{ width: `${((breakdown[s] ?? 0) / count) * 100}%`, height: 6, borderRadius: 3, backgroundColor: colors.ink }} />
              </View>
            </Row>
          ))}
        </View>
      </View>
      {reviews.map((r, n) => (
        <View key={`${r.created_at}-${n}`} style={{ backgroundColor: colors.card, borderRadius: 22, padding: 14, gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={8}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Txt style={{ fontFamily: fonts.bodyBold, color: colors.mintText, fontSize: 12, textAlign: 'center' }}>{r.first_name.slice(0, 1)}</Txt>
              </View>
              <View>
                <Txt variant="bodyBold">{r.first_name}</Txt>
                <Txt variant="small">{agoLabel(r.created_at)}</Txt>
              </View>
            </Row>
            <Badge tone="neutral" label={'★'.repeat(r.stars)} />
          </Row>
          <Txt style={{ color: colors.ink2 }}>{r.comment}</Txt>
        </View>
      ))}
    </>
  );
}
