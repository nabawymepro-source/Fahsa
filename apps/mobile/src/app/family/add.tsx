import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { BackHeader, Button, Chip, ErrorNote, Row, Screen, Txt } from '@/components/ui';
import { addMember } from '@/lib/api';
import { RELATION_AR, type Relation } from '@/lib/types';
import { colors, fonts } from '@/theme';

const RELATIONS: Relation[] = ['spouse', 'child', 'parent', 'other'];

export default function AddMemberScreen() {
  const [relation, setRelation] = useState<Relation>('child');
  const [name, setName] = useState('');
  const [birth, setBirth] = useState(''); // YYYY-MM-DD
  const [sex, setSex] = useState<'male' | 'female' | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const birthOk = birth === '' || /^\d{4}-\d{2}-\d{2}$/.test(birth);
  const canSave = name.trim().length >= 2 && consent && birthOk;
  const first = name.trim().split(' ')[0] || 'الفرد ده';

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await addMember({ full_name: name.trim(), relation, birth_date: birth || null, sex });
      router.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const input = { height: 56, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink, textAlign: 'right' } as const;

  return (
    <Screen>
      <BackHeader title="ضيف فرد للعيلة" />

      <Txt variant="label">صلة القرابة</Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        {RELATIONS.map((r) => (
          <Chip key={r} label={RELATION_AR[r]} selected={relation === r} onPress={() => setRelation(r)} />
        ))}
      </Row>

      <View style={{ gap: 8 }}>
        <Txt variant="label">الاسم</Txt>
        <TextInput maxFontSizeMultiplier={1.15} accessibilityLabel="الاسم" value={name} onChangeText={setName} placeholder="مثلًا: يوسف أحمد" placeholderTextColor={colors.muted} style={input} />
      </View>

      <Row style={{ alignItems: 'flex-start' }} gap={12}>
        <View style={{ flex: 1, gap: 8 }}>
          <Txt variant="label">تاريخ الميلاد</Txt>
          <TextInput maxFontSizeMultiplier={1.15} accessibilityLabel="تاريخ الميلاد" value={birth} onChangeText={setBirth} placeholder="2016-03-12" placeholderTextColor={colors.muted} keyboardType="numbers-and-punctuation" style={[input, { textAlign: 'left' }, !birthOk && { borderColor: colors.danger }]} />
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <Txt variant="label">النوع</Txt>
          <Row gap={6}>
            {(['male', 'female'] as const).map((s) => (
              <Pressable
                key={s}
                accessibilityRole="radio"
                accessibilityState={{ selected: sex === s }}
                onPress={() => setSex(s)}
                style={{ flex: 1, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: sex === s ? colors.mintSoft : colors.card, borderWidth: sex === s ? 2 : 1, borderColor: sex === s ? colors.mint : colors.line }}>
                <Txt variant="bodyBold">{s === 'male' ? 'ذكر' : 'أنثى'}</Txt>
              </Pressable>
            ))}
          </Row>
        </View>
      </Row>

      <View style={{ backgroundColor: colors.apricotSoft, borderRadius: 18, padding: 13, gap: 4 }}>
        <Txt variant="bodyBold">النتايج دي خاصة بالعيلة بس</Txt>
        <Txt variant="small" style={{ color: '#3A2A1C' }}>
          لو {first} أقل من ١٨ سنة، أنت المسؤول عن ملفه. ولما الكبار ينضموا بنفسهم، كل واحد بيوافق على مشاركة نتايجه.
        </Txt>
      </View>

      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent((c) => !c)} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: consent ? colors.mintText : colors.ink2, backgroundColor: consent ? colors.mintText : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
          {consent ? <Txt style={{ color: '#fff', fontSize: 11.5, lineHeight: 14 }}>✓</Txt> : null}
        </View>
        <Txt style={{ flex: 1 }}>موافق إن لابي يحفظ نتايج التحاليل في ملف {first}، وأقدر أمسحها في أي وقت.</Txt>
      </Pressable>

      {error ? <ErrorNote message={error} /> : null}
      <Button label={`ضيف ${first}`} onPress={save} loading={busy} disabled={!canSave} />
    </Screen>
  );
}
