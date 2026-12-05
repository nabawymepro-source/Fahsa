// Fahsa design tokens — the «إيصال واضح» direction.
export const colors = {
  ink: '#0F1F1C',
  ink2: '#4A5A57',
  muted: '#5F6F6B',
  mint: '#00A88F', // buttons/fills (with ink text on top)
  mintText: '#007F6C', // mint used as text on light backgrounds (passes contrast)
  mintDeep: '#005A4D',
  mintSoft: '#DDF4EF',
  mintGlow: '#3DDBC1', // accents on dark surfaces
  apricot: '#FF9F5A',
  apricotSoft: '#FFE3CC',
  bg: '#F6F5F1',
  card: '#FFFFFF',
  line: '#E7E4DD',
  inkSurface: '#1E332F',
  onInkMuted: '#BFD3CE',
  danger: '#9A4A0E',
} as const;

export const fonts = {
  display: 'Alexandria_700Bold',
  displayHeavy: 'Alexandria_800ExtraBold',
  displayMedium: 'Alexandria_600SemiBold',
  body: 'IBMPlexSansArabic_400Regular',
  bodyMedium: 'IBMPlexSansArabic_500Medium',
  bodyBold: 'IBMPlexSansArabic_600SemiBold',
} as const;

export const radius = { sm: 12, md: 16, lg: 20, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
