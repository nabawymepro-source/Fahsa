import Svg, { Circle, Rect } from 'react-native-svg';

import { colors } from '@/theme';

/** The Labby mark: an «l» and a dot on the brand colour (same shapes as the app icon). */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Rect width={120} height={120} rx={28} fill={colors.mint} />
      <Rect x={38} y={24} width={18} height={72} rx={9} fill={colors.card} />
      <Circle cx={76} cy={85} r={11} fill={colors.card} />
    </Svg>
  );
}
