// Fahsa design tokens — «كريمي دافي» direction: warm cream surfaces, burnt-orange brand,
// green for good news, one modern Arabic typeface (Almarai), hairline borders + soft shadows.
// Token names are kept from v1 so every screen picks up the new look.
import { Platform, type ViewStyle } from 'react-native';

export const colors = {
  ink: '#1F1A17', // main text, dark surfaces
  ink2: '#4A3F38',
  muted: '#7A6F66',
  mint: '#B5552B', // brand: burnt orange — buttons/fills (white text on top)
  mintText: '#A04A23', // brand as text on light backgrounds
  mintDeep: '#7A3417', // deep brand: gradient ends
  mintSoft: '#F4E4D8', // brand tint: selected states, badges, icon tiles
  mintGlow: '#E8A27F', // brand accent on dark surfaces
  apricot: '#B7832F', // secondary accent (radiology)
  apricotSoft: '#F2E8D3',
  bg: '#F5F0E8', // warm cream
  card: '#FFFDF9',
  line: '#E9E1D5',
  inkSurface: '#3A2F28',
  onInkMuted: '#C9B8A8',
  danger: '#B42318',
  success: '#2F7D4F', // good things: fast results, paid
  successSoft: '#E4EFE6',
} as const;

export const fonts = {
  display: 'Almarai_800ExtraBold',
  displayHeavy: 'Almarai_800ExtraBold',
  displayMedium: 'Almarai_700Bold',
  body: 'Almarai_400Regular',
  bodyMedium: 'Almarai_400Regular',
  bodyBold: 'Almarai_700Bold',
} as const;

export const radius = { sm: 12, md: 16, lg: 20, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

/** Soft elevation used by cards, the search box and the bottom bar. */
export const shadow = (level: 1 | 2 = 1): ViewStyle =>
  Platform.select<ViewStyle>({
    android: { elevation: level === 1 ? 2 : 6 },
    default: {
      shadowColor: '#4A2A18',
      shadowOpacity: level === 1 ? 0.05 : 0.12,
      shadowRadius: level === 1 ? 12 : 20,
      shadowOffset: { width: 0, height: level === 1 ? 4 : 8 },
    },
  })!;
