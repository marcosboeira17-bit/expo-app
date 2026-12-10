import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';

// A splash nativa não deve bloquear a navegação no navegador.
if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => undefined);
}

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    void import('@/services/notificacoes')
      .then(({ configurarNotificacoes }) => configurarNotificacoes())
      .catch(() => {
        console.warn('Não foi possível configurar o canal de notificações.');
      });
  }, []);

  return (
    <>
      {Platform.OS !== 'web' && <AnimatedSplashOverlay />}

      <Stack
        screenOptions={{
          headerShown: false,
          animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
        }}
      />
    </>
  );
}
