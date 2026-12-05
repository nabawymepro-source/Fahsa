import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BottomNav } from '@/components/bottom-nav';
import { Button, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { listMembers } from '@/lib/api';
import { useSession } from '@/lib/session';
import { RELATION_AR, type Member } from '@/lib/types';
import { colors, fonts } from '@/theme';

const AVATAR_BG = [colors.mint, colors.apricotSoft, '#E3E0F7', colors.mintSoft];

export default function FamilyScreen() {
  const { signedIn, signOut } = useSession();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      listMembers().then(setMembers).catch((e) => setError(e.message));
    }, [signedIn]),
  );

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
            {members.map((m, i) => (
              <View key={m.id} style={{ alignItems: 'center', gap: 6 }}>
                <View style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: AVATAR_BG[i % AVATAR_BG.length], alignItems: 'center', justifyContent: 'center' }}>
                  <Txt style={{ fontFamily: fonts.display, fontSize: 20, textAlign: 'center' }}>{m.full_name.trim().charAt(0)}</Txt>
                </View>
                <Txt variant="small" style={{ color: colors.ink, textAlign: 'center' }}>{m.relation === 'self' ? 'أنا' : m.full_name}</Txt>
              </View>
            ))}
          </Row>
        ) : null}

        {signedIn ? (
          <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 20, gap: 8 }}>
            <Txt variant="heading">النتايج هتظهر هنا</Txt>
            <Txt variant="small">
              أول ما المعمل يرفع نتيجة أي حد في العيلة، هتلاقيها هنا مترتبة بالتاريخ، وتقدر تبعتها للدكتور.
            </Txt>
          </View>
        ) : null}

        {members?.filter((m) => m.relation !== 'self').map((m) => (
          <Txt key={m.id} variant="small">{m.full_name} · {RELATION_AR[m.relation]}</Txt>
        ))}

        {signedIn ? <Button kind="ghost" label="تسجيل خروج" onPress={signOut} /> : null}
      </Screen>
      <BottomNav />
    </View>
  );
}
