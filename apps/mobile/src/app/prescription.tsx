import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { BackHeader, Badge, Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { WhatsAppLink } from '@/components/whatsapp';
import { listPrescriptions, listTests, sendPrescription } from '@/lib/api';
import { cart } from '@/lib/cart';
import { agoLabel, arNum } from '@/lib/format';
import { useSession } from '@/lib/session';
import { isDemo } from '@/lib/supabase';
import type { Prescription, Test } from '@/lib/types';
import { colors, fonts } from '@/theme';

type Photo = { uri: string; mimeType?: string | null };

const STEPS = ['ابعت صورة واضحة للروشتة كلها', 'فريقنا يقرأها ويحدد التحاليل والأشعة اللي فيها', 'تقارن الأسعار وتحجز من هنا'];

export default function PrescriptionScreen() {
  const { signedIn } = useSession();
  const allowed = signedIn || isDemo;
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [list, setList] = useState<Prescription[]>([]);
  const [tests, setTests] = useState<Test[]>([]);

  useEffect(() => {
    listTests().then(setTests).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!allowed) return;
      listPrescriptions().then(setList).catch(() => {});
    }, [allowed]),
  );

  async function pick(camera: boolean) {
    setError(null);
    setSent(false);
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return setError('محتاجين إذن الكاميرا عشان تصوّر الروشتة. تقدر تختار صورة من الصور بدلها.');
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
      const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!r.canceled && r.assets[0]) setPhoto({ uri: r.assets[0].uri, mimeType: r.assets[0].mimeType });
    } catch (e: any) {
      setError(e.message ?? 'حصلت مشكلة في فتح الصور.');
    }
  }

  async function send() {
    if (!photo) return;
    setBusy(true);
    setError(null);
    try {
      const rx = await sendPrescription(photo, note);
      setList((l) => [rx, ...l.filter((x) => x.id !== rx.id)]);
      setPhoto(null);
      setNote('');
      setSent(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const names = new Map(tests.map((t) => [t.id, t.name_ar]));

  return (
    <Screen>
      <BackHeader title="صوّر الروشتة" subtitle="وإحنا نقولك التحاليل اللي فيها وفين أرخص" />

      {!allowed ? (
        <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 18, gap: 10 }}>
          <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="lock" size={20} color={colors.mint} strokeWidth={1.8} />
          </View>
          <Txt variant="heading">سجّل الأول برقم موبايلك</Txt>
          <Txt variant="small">عشان نبعتلك الرد على حسابك، والروشتة تفضل خاصة بيك بس.</Txt>
          <Button label="سجّل برقم الموبايل" onPress={() => router.push({ pathname: '/login', params: { next: '/prescription' } })} />
        </View>
      ) : (
        <>
          <View style={{ backgroundColor: colors.ink, borderRadius: 28, padding: 14, gap: 12 }}>
            {photo ? (
              <View>
                <Image source={{ uri: photo.uri }} contentFit="cover" style={{ width: '100%', height: 260, borderRadius: 20 }} accessibilityLabel="صورة الروشتة" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="شيل الصورة"
                  onPress={() => setPhoto(null)}
                  style={{ position: 'absolute', top: 10, left: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(17,17,19,0.7)', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="close" size={16} color="#fff" strokeWidth={2.4} />
                </Pressable>
              </View>
            ) : (
              <View style={{ height: 200, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#3F3F46', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16 }}>
                <View style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="doc" size={26} color="#fff" strokeWidth={1.8} />
                </View>
                <Txt variant="bodyBold" style={{ color: '#fff', textAlign: 'center' }}>حط الروشتة في مكان منوّر</Txt>
                <Txt variant="small" style={{ color: colors.onInkMuted, textAlign: 'center' }}>وصوّرها كلها من فوق، من غير ضل على الكلام.</Txt>
              </View>
            )}
            <Row gap={8}>
              {Platform.OS !== 'web' ? <PickButton icon="camera" label={photo ? 'صوّر تاني' : 'صوّر'} primary onPress={() => pick(true)} /> : null}
              <PickButton icon="image" label="من الصور" primary={Platform.OS === 'web'} onPress={() => pick(false)} />
            </Row>
          </View>

          <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 16, gap: 10 }}>
            {STEPS.map((s, n) => (
              <Row key={s} gap={10}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: n === 0 ? colors.ink : colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 11.5, color: n === 0 ? '#fff' : colors.ink, textAlign: 'center' }}>{arNum(n + 1)}</Txt>
                </View>
                <Txt style={{ flex: 1, color: colors.ink2 }}>{s}</Txt>
              </Row>
            ))}
          </View>

          <TextInput
            maxFontSizeMultiplier={1.15}
            accessibilityLabel="ملاحظة"
            placeholder="ملاحظة (اختياري): مثلًا التحاليل دي لماما"
            placeholderTextColor={colors.muted}
            value={note}
            onChangeText={setNote}
            maxLength={300}
            multiline
            style={{ minHeight: 52, borderRadius: 20, backgroundColor: colors.card, paddingHorizontal: 16, paddingVertical: 14, fontFamily: fonts.body, fontSize: 12.5, color: colors.ink, textAlign: 'right', textAlignVertical: 'top' }}
          />

          {error ? <ErrorNote message={error} /> : null}
          {sent ? (
            <View style={{ backgroundColor: colors.successSoft, borderRadius: 18, padding: 13, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name="check" size={18} color={colors.success} strokeWidth={2.6} />
              <Txt variant="bodyBold" style={{ flex: 1, color: colors.success }}>وصلتنا. هنرد عليك هنا وفي الإشعارات في أقرب وقت.</Txt>
            </View>
          ) : null}
          <Button label="ابعت الروشتة" disabled={!photo} loading={busy} onPress={send} />

          {list.length ? (
            <>
              <Txt variant="heading" style={{ marginTop: 6 }}>روشتاتي</Txt>
              {list.map((rx) => (
                <RxCard key={rx.id} rx={rx} names={names} />
              ))}
            </>
          ) : null}
        </>
      )}

      <WhatsAppLink label="أو ابعتها لنا على واتساب" text="أهلًا لابي، دي صورة الروشتة. عايز أعرف الأسعار." />
    </Screen>
  );
}

function PickButton({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 48,
        borderRadius: 999,
        backgroundColor: primary ? colors.mint : colors.inkSurface,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        opacity: pressed ? 0.85 : 1,
      })}>
      <Icon name={icon} size={18} color="#fff" strokeWidth={1.9} />
      <Txt style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 12.5 }}>{label}</Txt>
    </Pressable>
  );
}

function RxCard({ rx, names }: { rx: Prescription; names: Map<string, string> }) {
  const replied = rx.status === 'replied';
  const ids = rx.test_ids.filter((id) => names.has(id));
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 14, gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={10} style={{ flex: 1 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: replied ? colors.successSoft : colors.apricotSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={replied ? 'check' : 'clock'} size={17} color={replied ? colors.success : colors.apricot} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="bodyBold" numberOfLines={1}>{rx.note || 'روشتة'}</Txt>
            <Txt variant="small">اتبعتت {agoLabel(rx.created_at)}</Txt>
          </View>
        </Row>
        <Badge tone={replied ? 'glow' : 'apricot'} label={replied ? 'اترد عليها' : 'بنراجعها'} />
      </Row>
      {replied ? (
        <>
          {rx.reply_ar ? <Txt style={{ color: colors.ink2 }}>{rx.reply_ar}</Txt> : null}
          {ids.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {ids.map((id) => (
                <View key={id} style={{ backgroundColor: colors.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Txt variant="small" style={{ color: colors.ink }}>{names.get(id)}</Txt>
                </View>
              ))}
            </View>
          ) : null}
          {ids.length ? (
            <Button
              label="قارن الأسعار واحجز"
              onPress={() => {
                cart.set(ids);
                router.push({ pathname: '/compare', params: { tests: ids.join(',') } });
              }}
            />
          ) : null}
        </>
      ) : (
        <Txt variant="small">فريقنا بيقرأ الروشتة، وهيوصلك إشعار أول ما نرد.</Txt>
      )}
    </View>
  );
}
