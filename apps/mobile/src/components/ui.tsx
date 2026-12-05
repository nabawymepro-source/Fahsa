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

import { colors, fonts, radius } from '@/theme';

type Variant = 'title' | 'heading' | 'price' | 'priceLg' | 'body' | 'bodyBold' | 'small' | 'label';

const variants: Record<Variant, TextStyle> = {
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 36, color: colors.ink },
  heading: { fontFamily: fonts.displayMedium, fontSize: 17, lineHeight: 26, color: colors.ink },
  price: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.ink },
  priceLg: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 46, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: colors.ink },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 24, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20, color: colors.muted },
  label: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.ink },
};

export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[variants[variant], { textAlign: 'right', writingDirection: 'rtl' }, style]} />;
}

export function Screen({
  children,
  scroll = true,
  footer,
  dark,
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  dark?: boolean;
}) {
  const bg = dark ? colors.ink : colors.bg;
  const body = <View style={s.body}>{children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={['top']}>
      {scroll ? <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>{body}</ScrollView> : body}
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
  const fg = kind === 'dark' ? '#fff' : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        kind === 'ghost' && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={{ fontFamily: kind === 'ghost' ? fonts.bodyBold : fonts.display, fontSize: 16, color: fg }}>{label}</Text>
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
  return <View style={[s.card, highlight && { borderWidth: 2, borderColor: colors.mint }, style]}>{children}</View>;
}

export function Badge({ label, tone = 'mint' }: { label: string; tone?: 'mint' | 'apricot' | 'glow' }) {
  const bg = tone === 'mint' ? colors.mintSoft : tone === 'apricot' ? colors.apricotSoft : colors.mintGlow;
  const fg = tone === 'mint' ? colors.mintDeep : colors.ink;
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: fg }}>{label}</Text>
    </View>
  );
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Footer({ children }: { children: ReactNode }) {
  return <View style={s.footer}>{children}</View>;
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <View style={{ backgroundColor: colors.apricotSoft, borderRadius: radius.md, padding: 12 }}>
      <Txt style={{ color: colors.ink }}>{message}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn: { height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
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
  card: { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 12 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
});
