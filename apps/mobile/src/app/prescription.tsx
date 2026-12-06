import { Linking, View } from 'react-native';

import { BackHeader, Button, Screen, Txt } from '@/components/ui';
import { colors } from '@/theme';

// MVP: reading prescriptions automatically comes later. For now the photo goes to our WhatsApp,
// a person reads it and replies with prices (same as the manual validation phase).
const WHATSAPP = process.env.EXPO_PUBLIC_WHATSAPP_NUMBER; // e.g. 2010XXXXXXXX

export default function PrescriptionScreen() {
  const text = encodeURIComponent('أهلًا فحصة، دي صورة الروشتة. عايز أعرف الأسعار في سموحة وسيدي جابر.');
  return (
    <Screen>
      <BackHeader title="صوّر الروشتة" />
      <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 8 }}>
        <Txt variant="heading">ابعتها على واتساب</Txt>
        <Txt style={{ color: colors.ink2 }}>
          صوّر الروشتة وابعتها لنا، وفي خلال دقايق هنبعتلك التحاليل اللي فيها وأسعار ٣ معامل جنبك.
        </Txt>
      </View>
      <Button
        label="افتح واتساب"
        disabled={!WHATSAPP}
        onPress={() => Linking.openURL(`https://wa.me/${WHATSAPP}?text=${text}`)}
      />
      {!WHATSAPP ? <Txt variant="small">رقم الواتساب لسه متضافش (EXPO_PUBLIC_WHATSAPP_NUMBER).</Txt> : null}
    </Screen>
  );
}
