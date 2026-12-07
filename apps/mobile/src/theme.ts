// Labby design tokens — modern direction: cool light-grey ground, white cards, near-black text and
// primary buttons, one vivid orange accent (the logo), one modern Arabic typeface (Readex Pro).
// Token names are kept from v1 so every screen picks up the look.
import { Platform, type ViewStyle } from 'react-native';

export const colors = {
  ink: '#111113', // main text, primary buttons, dark surfaces
  ink2: '#3F3F46',
  muted: '#6B6B75',
  mint: '#F0622D', // brand orange — the logo, icons, selected rings, progress (not for small white text)
  mintText: '#C2471A', // brand as text on light backgrounds
  mintDeep: '#9A3412',
  mintSoft: '#FFEDE4', // brand tint: icon tiles, chips
  mintGlow: '#FF9B73', // brand accent on dark surfaces
  apricot: '#B45309', // amber: «pending», new labs
  apricotSoft: '#FEF3C7',
  bg: '#F5F5F7',
  card: '#FFFFFF',
  line: '#E9E9EE',
  inkSurface: '#26262B',
  onInkMuted: '#C9C9D1',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  success: '#15803D', // good news: savings, paid, open now
  successSoft: '#DCFCE7',
} as const;

export const fonts = {
  display: 'ReadexPro_700Bold',
  displayHeavy: 'ReadexPro_700Bold',
  displayMedium: 'ReadexPro_600SemiBold',
  body: 'ReadexPro_400Regular',
  bodyMedium: 'ReadexPro_500Medium',
  bodyBold: 'ReadexPro_600SemiBold',
} as const;

export const radius = { sm: 12, md: 16, lg: 22, xl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

/** Soft elevation used by cards, the search box and floating bars. */
export const shadow = (level: 1 | 2 = 1): ViewStyle =>
  Platform.select<ViewStyle>({
    android: { elevation: level === 1 ? 1 : 8 },
    default: {
      shadowColor: '#111113',
      shadowOpacity: level === 1 ? 0.05 : 0.14,
      shadowRadius: level === 1 ? 14 : 24,
      shadowOffset: { width: 0, height: level === 1 ? 6 : 10 },
    },
  })!;
