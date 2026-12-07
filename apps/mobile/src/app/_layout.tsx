import { ReadexPro_400Regular, ReadexPro_500Medium, ReadexPro_600SemiBold, ReadexPro_700Bold } from '@expo-google-fonts/readex-pro';
import { useFonts } from 'expo-font';
import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { I18nManager, Platform, View } from 'react-native';

import { SessionProvider } from '@/lib/session';
import { colors } from '@/theme';

// Arabic-first app: lay everything out right-to-left on every platform.
// The expo-localization plugin in app.json makes Android/iOS start in RTL from the very first
// launch; this is a fallback for builds made without it (takes effect from the next launch).
if (Platform.OS !== 'web') {
  if (!I18nManager.isRTL) {
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(true);
  }
  // Our styles say textAlign 'right' meaning the physical right edge, as on web.
  // Without this, RN flips 'right' to the left edge in RTL and Arabic text ends up left-aligned.
  I18nManager.swapLeftAndRightInRTL(false);
}

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ReadexPro_400Regular,
    ReadexPro_500Medium,
    ReadexPro_600SemiBold,
    ReadexPro_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.dir = 'rtl';
      document.documentElement.lang = 'ar';
    }
  }, []);

  if (!loaded && !error) return null;

  return (
    <LocaleProvider direction="rtl">
      <SessionProvider>
        <StatusBar style="dark" />
        {Platform.OS === 'web' ? (
          // On tablets and desktops keep the app at phone width, centred, like a device on the page.
          <View style={{ flex: 1, backgroundColor: colors.line, alignItems: 'center' }}>
            <View style={{ flex: 1, width: '100%', maxWidth: 480, backgroundColor: colors.bg, overflow: 'hidden' }}>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
            </View>
          </View>
        ) : (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        )}
      </SessionProvider>
    </LocaleProvider>
  );
}
