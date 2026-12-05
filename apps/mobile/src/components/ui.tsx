import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { colors, fonts, radius, shadow } from '@/theme';

type Variant = 'title' | 'heading' | 'price' | 'priceLg' | 'body' | 'bodyBold' | 'small' | 'label';

const variants: Record<Variant, TextStyle> = {
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 36, color: colors.ink },
  heading: { fontFamily: fonts.displayMedium, fontSize: 16, lineHeight: 26, color: colors.ink },
  price: { fontFamily: fonts.display, fontSize: 20, lineHeight: 28, color: colors.ink },
  priceLg: { fontFamily: fonts.displayHeavy, fontSize: 28, lineHeight: 38, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 25, color: colors.ink },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 25, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 20, color: colors.muted },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 24, color: colors.ink },
};

export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[variants[variant], { textAlign: 'right', writingDirection: 'rtl' }, style]} />;
}

export function Screen({
  children,
  scroll = true,
  footer,
  dark,
  topColor,
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  dark?: boolean;
  /** Colour behind the status bar, for screens that open with a coloured hero. */
  topColor?: string;
}) {
  const bg = dark ? colors.ink : colors.bg;
  const body = <View style={s.body}>{children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: topColor ?? bg }} edges={['top']}>
      {scroll ? (
        <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={{ paddingBottom: 32 }}>
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, backgroundColor: bg }}>{body}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function BackHeader({ title, subtitle, dark }: { title?: string; subtitle?: string; dark?: boolean }) {
  return (
    <View style={s.headerRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="رجوع"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={[s.iconBtn, dark && { backgroundColor: colors.inkSurface, borderColor: colors.inkSurface }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path d="m9 18 6-6-6-6" stroke={dark ? '#fff' : colors.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {title ? (
        <View style={{ flex: 1 }}>
          <Txt variant="title" style={[{ fontSize: 22 }, dark && { color: '#fff' }]}>{title}</Txt>
          {subtitle ? <Txt variant="small">{subtitle}</Txt> : null}
        </View>
      ) : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'dark' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = kind === 'primary' ? colors.mint : kind === 'dark' ? colors.ink : colors.card;
  const fg = kind === 'ghost' ? colors.mintText : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        kind === 'primary' && !disabled && shadow(2),
        kind === 'primary' && !disabled && { shadowColor: colors.mint },
        kind === 'ghost' && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={{ fontFamily: fonts.display, fontSize: 16, color: fg }}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[s.chip, selected ? { backgroundColor: colors.ink, borderColor: colors.ink } : null]}>
      <Text style={{ fontFamily: selected ? fonts.bodyBold : fonts.bodyMedium, fontSize: 14, color: selected ? '#fff' : colors.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({ children, style, highlight }: { children: ReactNode; style?: StyleProp<ViewStyle>; highlight?: boolean }) {
  return <View style={[s.card, shadow(1), highlight && { borderWidth: 2, borderColor: colors.mint }, style]}>{children}</View>;
}

export function Badge({ label, tone = 'mint' }: { label: string; tone?: 'mint' | 'apricot' | 'glow' }) {
  const bg = tone === 'mint' ? colors.mintSoft : tone === 'apricot' ? colors.apricotSoft : colors.successSoft;
  const fg = tone === 'mint' ? colors.mintText : tone === 'apricot' ? '#B4471A' : colors.success;
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: fg }}>{label}</Text>
    </View>
  );
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Footer({ children }: { children: ReactNode }) {
  return <View style={[s.footer, shadow(2)]}>{children}</View>;
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <View style={{ backgroundColor: colors.apricotSoft, borderRadius: radius.md, padding: 12 }}>
      <Txt style={{ color: colors.ink }}>{message}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 16, gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    ...shadow(1),
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn: { height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  chip: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
});
