import { useMemo } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Chip, Row, Txt } from '@/components/ui';
import { dayLabel, hourLabel } from '@/lib/format';
import type { VisitChoice } from '@/lib/types';
import { colors, fonts } from '@/theme';

const HOURS = [9, 11, 13, 15, 17, 19, 21];

function startOfDay(offset: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}

/** Day + time chips (or "any time"), and a home-visit option when the lab offers it. */
export function VisitPicker({ value, onChange, homeVisitAvailable }: { value: VisitChoice; onChange: (v: VisitChoice) => void; homeVisitAvailable: boolean }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => startOfDay(i)), []);
  const picked = value.visit_at ? new Date(value.visit_at) : null;
  const pickedDay = picked ? days.findIndex((d) => d.toDateString() === picked.toDateString()) : -1;
  const dayIdx = pickedDay === -1 ? null : pickedDay;
  const soonest = Date.now() + 60 * 60_000;

  function setSlot(day: number, hour: number) {
    const d = new Date(days[day]);
    d.setHours(hour);
    onChange({ ...value, visit_at: d.toISOString() });
  }
  function pickDay(i: number) {
    const ok = (h: number) => new Date(days[i]).setHours(h) > soonest;
    const keep = picked && ok(picked.getHours()) ? picked.getHours() : HOURS.find(ok);
    if (keep !== undefined) setSlot(i, keep);
  }
  const hours = dayIdx === null ? [] : HOURS.filter((h) => new Date(days[dayIdx]).setHours(h) > soonest);
  const todayHasSlots = HOURS.some((h) => new Date(days[0]).setHours(h) > soonest);

  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="أي وقت" selected={!value.visit_at} onPress={() => onChange({ ...value, visit_at: null })} />
        {days.map((d, i) => (i === 0 && !todayHasSlots ? null : <Chip key={i} label={dayLabel(d)} selected={dayIdx === i} onPress={() => pickDay(i)} />))}
      </ScrollView>
      {dayIdx !== null ? (
        <Row style={{ flexWrap: 'wrap' }}>
          {hours.map((h) => (
            <Chip key={h} label={hourLabel(h)} selected={picked?.getHours() === h} onPress={() => setSlot(dayIdx, h)} />
          ))}
        </Row>
      ) : (
        <Txt variant="small">تروح في أي وقت في مواعيد المعمل.</Txt>
      )}

      {homeVisitAvailable ? (
        <View style={{ gap: 8 }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: value.home_visit }}
            onPress={() => onChange({ ...value, home_visit: !value.home_visit })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 16, padding: 12, borderWidth: value.home_visit ? 2 : 1, borderColor: value.home_visit ? colors.mint : colors.line }}>
            <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: value.home_visit ? colors.mint : colors.line, backgroundColor: value.home_visit ? colors.mint : 'transparent' }} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyBold">زيارة منزلية</Txt>
              <Txt variant="small">المعمل يبعت حد يسحب العينة في البيت</Txt>
            </View>
          </Pressable>
          {value.home_visit ? (
            <TextInput
              maxFontSizeMultiplier={1.15}
              accessibilityLabel="العنوان"
              placeholder="العنوان بالتفصيل: الشارع، رقم العمارة، الدور"
              placeholderTextColor={colors.muted}
              value={value.home_address ?? ''}
              onChangeText={(t) => onChange({ ...value, home_address: t })}
              multiline
              maxLength={300}
              style={{ minHeight: 64, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, padding: 12, fontFamily: fonts.body, fontSize: 13, color: colors.ink, textAlign: 'right', textAlignVertical: 'top' }}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
