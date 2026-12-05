import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BottomNav } from '@/components/bottom-nav';
import { Badge, Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { listMembers, listResults, resultUrl } from '@/lib/api';
import { arNum } from '@/lib/format';
import { useSession } from '@/lib/session';
import { RELATION_AR, type Member, type ResultItem } from '@/lib/types';
import { colors, fonts } from '@/theme';

const AVATAR_BG = [colors.mint, colors.apricotSoft, '#E3E0F7', colors.mintSoft];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const dateAr = (iso: string) => {
  const d = new Date(iso);
  return `${arNum(d.getDate())} ${MONTHS[d.getMonth()]} ${arNum(d.getFullYear())}`;
};

export default function FamilyScreen() {
  const { signedIn, signOut } = useSession();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [results, setResults] = useState<ResultItem[]>([]);
  const [who, setWho] = useState<string | 'all'>('all');
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      listMembers().then(setMembers).catch((e) => setError(e.message));
      listResults().then(setResults).catch((e) => setError(e.message));
    }, [signedIn]),
  );

  const shown = who === 'all' ? results : results.filter((r) => r.member_id === who);
  const nameOf = (id: string) => {
    const m = members?.find((x) => x.id === id);
    return !m ? '' : m.relation === 'self' ? 'أنا' : m.full_name;
  };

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

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="title">ملف العيلة</Txt>
          {signedIn ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إضافة فرد"
              onPress={() => router.push('/family/add')}
              style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Path d="M12 5v14M5 12h14" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
              </Svg>
            </Pressable>
          ) : null}
        </Row>

        {!signedIn ? (
          <View style={{ gap: 12 }}>
            <Txt style={{ color: colors.ink2 }}>نتايج العيلة كلها في مكان واحد: ليك، ولأهلك، ولأولادك.</Txt>
            <Button label="سجّل برقم الموبايل" onPress={() => router.push({ pathname: '/login', params: { next: '/family' } })} />
          </View>
        ) : null}
        {error ? <ErrorNote message={error} /> : null}

        {members ? (
          <Row style={{ flexWrap: 'wrap' }} gap={14}>
            <MemberPill label="الكل" initial="★" bg={colors.card} selected={who === 'all'} onPress={() => setWho('all')} />
            {members.map((m, i) => (
              <MemberPill
                key={m.id}
                label={m.relation === 'self' ? 'أنا' : m.full_name}
                initial={m.full_name.trim().charAt(0)}
                bg={AVATAR_BG[i % AVATAR_BG.length]}
                selected={who === m.id}
                onPress={() => setWho(m.id)}
              />
            ))}
          </Row>
        ) : null}

        {signedIn ? <Txt variant="label">النتايج</Txt> : null}
        {signedIn && shown.length === 0 ? (
          <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 20, gap: 6 }}>
            <Txt variant="heading">لسه مفيش نتايج هنا</Txt>
            <Txt variant="small">أول ما المعمل يرفع النتيجة، هتظهر هنا ويوصلك إشعار.</Txt>
          </View>
        ) : null}

        {shown.map((r) => (
          <View key={r.id} style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 16, gap: 10 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyBold">{r.tests.join(' + ')}</Txt>
                <Txt variant="small">{nameOf(r.member_id)} · {r.lab_name} · {dateAr(r.created_at)}</Txt>
              </View>
              <Badge label="PDF" />
            </Row>
            <Row>
              <Button kind="ghost" style={{ flex: 1, height: 44 }} label="افتح" loading={opening === r.id} onPress={() => open(r, false)} />
              <Button style={{ flex: 1, height: 44 }} label="ابعت للدكتور" onPress={() => open(r, true)} />
            </Row>
          </View>
        ))}
        {signedIn && results.length > 0 ? <Txt variant="small">فحصة مش بتشخّص. اعرض النتيجة على دكتورك.</Txt> : null}

        {members?.filter((m) => m.relation !== 'self').length ? (
          <View style={{ gap: 4 }}>
            {members.filter((m) => m.relation !== 'self').map((m) => (
              <Txt key={m.id} variant="small">{m.full_name} · {RELATION_AR[m.relation]}</Txt>
            ))}
          </View>
        ) : null}

        {signedIn ? <Button kind="ghost" label="تسجيل خروج" onPress={signOut} /> : null}
      </Screen>
      <BottomNav />
    </View>
  );
}

function MemberPill({ label, initial, bg, selected, onPress }: { label: string; initial: string; bg: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: selected ? 3 : 1, borderColor: selected ? colors.ink : colors.line }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 20, textAlign: 'center' }}>{initial}</Txt>
      </View>
      <Txt variant="small" style={{ color: colors.ink, textAlign: 'center', fontFamily: selected ? fonts.bodyBold : fonts.body }}>{label}</Txt>
    </Pressable>
  );
}
