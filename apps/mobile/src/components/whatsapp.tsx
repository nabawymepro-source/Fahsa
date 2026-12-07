import { Linking, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Txt } from '@/components/ui';
import { colors, fonts } from '@/theme';

/** Support WhatsApp number, international format without + (e.g. 2010XXXXXXXX). */
export const WHATSAPP = process.env.EXPO_PUBLIC_WHATSAPP_NUMBER;

export const openWhatsApp = (text?: string) =>
  Linking.openURL(`https://wa.me/${WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ''}`);

/** A small "talk to us on WhatsApp" link. Hidden when no number is configured. */
export function WhatsAppLink({ label, text, onDark }: { label: string; text?: string; onDark?: boolean }) {
  if (!WHATSAPP) return null;
  const color = onDark ? colors.onInkMuted : colors.ink2;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => openWhatsApp(text)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 8, opacity: pressed ? 0.7 : 1 })}>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M4 20l1.2-3.6A8 8 0 1 1 8 19.1L4 20Z" stroke="#25A244" strokeWidth={2} strokeLinejoin="round" />
        <Path d="M9 9.5c.3 2 2.2 4.2 4.5 4.8l1-1.1 1.8.8c-.2 1-1 1.7-2 1.6-3-.3-6.3-3.6-6.6-6.6-.1-1 .6-1.8 1.6-2l.8 1.8-1.1.7Z" fill="#25A244" />
      </Svg>
      <Txt style={{ color, fontFamily: fonts.bodyBold, fontSize: 12.5 }}>{label}</Txt>
    </Pressable>
  );
}
