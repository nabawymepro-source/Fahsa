import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Txt } from '@/components/ui';
import { egp } from '@/lib/format';
import type { Test } from '@/lib/types';
import { colors, fonts } from '@/theme';

/** One test with its «from» price, the usual price struck through, and a round add/remove button. */
export function TestRow({ t, picked, onToggle }: { t: Test; picked: boolean; onToggle: () => void }) {
  const scan = t.kind === 'radiology';
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked }}
      accessibilityLabel={`${t.name_ar}${t.from_egp ? `، من ${egp(t.from_egp)}` : ''}`}
      onPress={onToggle}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: colors.card,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: picked ? colors.ink : colors.card,
        opacity: pressed ? 0.9 : 1,
      })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="bodyBold" numberOfLines={1}>{t.name_ar}</Txt>
        <Txt variant="small" numberOfLines={1}>
          {t.from_egp ? (
            <>
              من <Txt variant="small" style={{ color: colors.ink, fontFamily: fonts.bodyBold }}>{egp(t.from_egp)}</Txt>
              {t.from_list_egp ? <Txt variant="small" style={{ textDecorationLine: 'line-through' }}>{`  ${egp(t.from_list_egp)}`}</Txt> : null}
            </>
          ) : (
            'قريب في المعامل'
          )}
          {t.prep_ar ? ` · ${t.prep_ar}` : scan ? ' · أشعة' : ''}
        </Txt>
      </View>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: picked ? colors.ink : colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name={picked ? 'check' : 'plus'} size={18} color={picked ? '#fff' : colors.ink} strokeWidth={2.4} />
      </View>
    </Pressable>
  );
}
