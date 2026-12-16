import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AvisoTempoReal from '@/components/AvisoTempoReal';
// Importado aqui (no carregamento do app) para a tarefa de localização em
// segundo plano existir também quando o Android acorda o app fechado.
import { retomarCompartilhamento } from '@/services/localizacaoTecnicos';
import { iniciarEnvioAutomatico } from '@/services/filaOrdens';

// A splash nativa não deve bloquear a navegação no navegador.
if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => undefined);
}

export default function RootLayout() {
  // O.S. abertas sem internet: envia sozinho quando a conexão volta.
  useEffect(() => {
    iniciarEnvioAutomatico();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // Se o técnico deixou a localização ligada, volta a compartilhar
    // (ex.: depois de reiniciar o celular).
    void retomarCompartilhamento().catch(() => undefined);

    void import('@/services/notificacoes')
      .then(({ configurarNotificacoes }) => configurarNotificacoes())
      .catch(() => {
        console.warn('Não foi possível configurar o canal de notificações.');
      });
  }, []);

  // Tocar no aviso de O.S. abre a ordem no app.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let assinatura: { remove: () => void } | null = null;
    let cancelado = false;

    void import('expo-notifications').then((Notifications) => {
      if (cancelado) return;
      const abrir = (resposta: { notification: { request: { content: { data?: Record<string, unknown> | null } } } } | null) => {
        const dados = resposta?.notification.request.content.data;
        const id = Number(dados?.ordemServicoId);
        if ((dados?.tipo === 'nova-os' || dados?.tipo === 'os-concluida' || dados?.tipo === 'os-pendente' || dados?.tipo === 'os-excluida') && Number.isInteger(id) && id > 0) {
          router.push({ pathname: '/ordem-detalhes', params: { id: String(id) } });
        }
      };
      assinatura = Notifications.addNotificationResponseReceivedListener(abrir);
    }).catch(() => undefined);

    return () => { cancelado = true; assinatura?.remove(); };
  }, []);

  // O KeyboardProvider faz as telas com formulário rolarem até o campo
  // que está sendo preenchido, sem o teclado ficar por cima dele.
  return (
    <KeyboardProvider>
      {Platform.OS !== 'web' && <AnimatedSplashOverlay />}

      <Stack
        screenOptions={{
          headerShown: false,
          animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
        }}
      />

      {/* "Fulano concluiu a O.S. #12" quando outra pessoa altera uma O.S. */}
      <AvisoTempoReal />
    </KeyboardProvider>
  );
}