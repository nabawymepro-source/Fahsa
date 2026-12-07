import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Txt } from '@/components/ui';
import { colors, fonts } from '@/theme';

/** Circular progress with a number in the middle (days left to a check-up). */
export function Ring({
  size = 76,
  stroke = 7,
  progress,
  value,
  unit,
  color = colors.mint,
  track = colors.mintSoft,
  textColor = colors.ink,
  unitColor = colors.muted,
}: {
  size?: number;
  stroke?: number;
  /** 0..1 of the period that has passed */
  progress: number;
  value: string;
  unit?: string;
  color?: string;
  track?: string;
  textColor?: string;
  unitColor?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0.02, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * p} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: size > 80 ? 20 : 17, lineHeight: size > 80 ? 26 : 22, color: textColor, textAlign: 'center' }}>{value}</Txt>
        {unit ? <Txt style={{ fontSize: 10, lineHeight: 13, color: unitColor, textAlign: 'center' }}>{unit}</Txt> : null}
      </View>
    </View>
  );
}
