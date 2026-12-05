import { router, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors, fonts } from '@/theme';

const items = [
  { href: '/', label: 'احجز', icon: 'search' },
  { href: '/bookings', label: 'حجوزاتي', icon: 'ticket' },
  { href: '/family', label: 'العيلة', icon: 'family' },
] as const;

function Icon({ name, color }: { name: (typeof items)[number]['icon']; color: string }) {
  const p = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {name === 'search' && (
        <>
          <Circle cx={11} cy={11} r={6} {...p} />
          <Path d="m20 20-4.2-4.2" {...p} />
        </>
      )}
      {name === 'ticket' && <Path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4Z" {...p} />}
      {name === 'family' && (
        <>
          <Circle cx={9} cy={8} r={3.5} {...p} />
          <Path d="M3 20a6 6 0 0 1 12 0" {...p} />
          <Circle cx={17} cy={9} r={2.5} {...p} />
          <Path d="M15.5 14.5A5 5 0 0 1 21 19" {...p} />
        </>
      )}
    </Svg>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: 18, paddingTop: 8 }}>
      {items.map((it) => {
        const active = it.href === '/' ? path === '/' : path.startsWith(it.href);
        const color = active ? colors.mintText : colors.ink2;
        return (
          <Pressable
            key={it.href}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => router.replace(it.href)}
            style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 48, justifyContent: 'center' }}>
            <Icon name={it.icon} color={color} />
            <Text style={{ fontFamily: active ? fonts.bodyBold : fonts.body, fontSize: 12, color }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
