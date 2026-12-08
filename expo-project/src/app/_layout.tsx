import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';

void SplashScreen.preventAutoHideAsync().catch((erro) => {
  console.warn('Não foi possível manter a splash screen:', erro);
});

export default function RootLayout() {
  return (
    <>
      <AnimatedSplashOverlay />

      {/* O Expo Router registra automaticamente as telas da pasta app. */}
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      />
    </>
  );
}
