import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { colors, fonts, radius, shadow } from '@/theme';

type Variant = 'title' | 'heading' | 'price' | 'priceLg' | 'body' | 'bodyBold' | 'small' | 'label';

const variants: Record<Variant, TextStyle> = {
  title: { fontFamily: fonts.display, fontSize: 20, lineHeight: 30, color: colors.ink },
  heading: { fontFamily: fonts.displayMedium, fontSize: 14.5, lineHeight: 22, color: colors.ink },
  price: { fontFamily: fonts.display, fontSize: 17, lineHeight: 24, color: colors.ink },
  priceLg: { fontFamily: fonts.displayHeavy, fontSize: 21, lineHeight: 29, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 20, color: colors.ink },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 12.5, lineHeight: 20, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 11, lineHeight: 17, color: colors.muted },
  label: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 20, color: colors.ink },
};

export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  // Web needs an explicit right alignment. On Android/iOS the app runs in RTL, where React Native
  // treats textAlign 'right' as "end" and draws it on the LEFT; leaving it unset aligns Arabic to
  // the right. So drop 'right' on native and keep only real overrides like 'center'.
  let flat: TextStyle = StyleSheet.flatten([variants[variant], style]) ?? {};
  if (Platform.OS === 'web') flat = { textAlign: 'right', writingDirection: 'rtl', ...flat };
  else if (flat.textAlign === 'right') flat = { ...flat, textAlign: undefined };
  // Cap the phone's accessibility font scale so big system fonts don't break the layout.
  return <Text maxFontSizeMultiplier={1.15} {...rest} style={flat} />;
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
  // Android is edge-to-edge: keep content and footers clear of the system navigation bar.
  const { bottom } = useSafeAreaInsets();
  const body = <View style={s.body}>{children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: topColor ?? bg }} edges={['top']}>
      {scroll ? (
        <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={{ paddingBottom: 32 + (footer ? 0 : bottom) }}>
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, backgroundColor: bg, paddingBottom: footer ? 0 : bottom }}>{body}</View>
      )}
      {footer ? <View style={{ backgroundColor: bg, paddingBottom: bottom }}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function BackHeader({ title, subtitle, dark, right }: { title?: string; subtitle?: string; dark?: boolean; right?: ReactNode }) {
  return (
    <View style={s.headerRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="رجوع"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={[s.iconBtn, dark && { backgroundColor: colors.inkSurface, borderColor: colors.inkSurface }]}>
        <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
          <Path d="M5 12h14M13 6l6 6-6 6" stroke={dark ? '#fff' : colors.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      <View style={{ flex: 1 }}>
        {title ? <Txt variant="title" numberOfLines={2} style={[{ fontSize: 17, lineHeight: 25 }, dark && { color: '#fff' }]}>{title}</Txt> : null}
        {subtitle ? <Txt variant="small">{subtitle}</Txt> : null}
      </View>
      {right}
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
  kind?: 'primary' | 'dark' | 'ghost' | 'light' | 'accent';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = kind === 'primary' || kind === 'dark' ? colors.ink : kind === 'accent' ? colors.mintSoft : colors.card;
  const fg = kind === 'primary' || kind === 'dark' ? '#fff' : kind === 'accent' ? colors.mintText : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        kind === 'ghost' && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: fg }}>{label}</Text>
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
      <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: selected ? fonts.bodyBold : fonts.body, fontSize: 12, color: selected ? '#fff' : colors.ink2 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({ children, style, highlight }: { children: ReactNode; style?: StyleProp<ViewStyle>; highlight?: boolean }) {
  return <View style={[s.card, highlight && { borderWidth: 2, borderColor: colors.ink }, style]}>{children}</View>;
}

type Tone = 'mint' | 'apricot' | 'glow' | 'danger' | 'neutral' | 'dark';
const TONES: Record<Tone, [string, string]> = {
  mint: [colors.mintSoft, colors.mintText],
  apricot: [colors.apricotSoft, '#92400E'],
  glow: [colors.successSoft, colors.success],
  danger: [colors.dangerSoft, colors.danger],
  neutral: [colors.bg, colors.ink2],
  dark: [colors.ink, '#fff'],
};

export function Badge({ label, tone = 'mint' }: { label: string; tone?: Tone }) {
  const [bg, fg] = TONES[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: fonts.bodyBold, fontSize: 10.5, color: fg }}>{label}</Text>
    </View>
  );
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/** Floating white bar at the bottom of a screen: price on one side, the main button on the other. */
export function Footer({ children }: { children: ReactNode }) {
  return <View style={[s.footer, shadow(2)]}>{children}</View>;
}

/** One rounded track with options inside it (sort orders and the like). */
export function Segmented<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.line, borderRadius: radius.pill, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.key)}
            style={[{ flex: 1, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }, on && { backgroundColor: colors.card }, on && shadow(1)]}>
            <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: on ? fonts.bodyBold : fonts.body, fontSize: 12, color: on ? colors.ink : colors.ink2 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Round white icon button (44 pt) for headers and toolbars. */
export function IconButton({ label, onPress, children, dark }: { label: string; onPress?: () => void; children: ReactNode; dark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.iconBtn, dark && { backgroundColor: colors.ink }, { opacity: pressed ? 0.85 : 1 }]}>
      {children}
    </Pressable>
  );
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
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn: { height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.card,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 14,
    marginBottom: 12,
    marginTop: 4,
    padding: 10,
    paddingStart: 16,
    backgroundColor: colors.card,
    borderRadius: 28,
  },
});
