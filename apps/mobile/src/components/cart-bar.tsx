import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Footer, Txt } from '@/components/ui';
import { arNum } from '@/lib/format';
import { cart, useCart } from '@/lib/cart';
import type { Test } from '@/lib/types';

/** Floating bar while tests are picked: what's in the basket and «قارن الأسعار». */
export function CartBar({ tests }: { tests: Test[] }) {
  const picked = useCart();
  if (picked.length === 0) return null;
  const names = tests.filter((t) => picked.includes(t.id)).map((t) => t.name_ar);
  return (
    <Footer>
      <View style={{ flex: 1 }}>
        <Txt variant="small">{picked.length === 1 ? 'اخترت تحليل واحد' : `اخترت ${arNum(picked.length)} تحاليل`}</Txt>
        <Txt variant="bodyBold" numberOfLines={1}>{names.join(' + ')}</Txt>
      </View>
      <Button label="قارن الأسعار" onPress={() => router.push({ pathname: '/compare', params: { tests: cart.get().join(',') } })} />
    </Footer>
  );
}
