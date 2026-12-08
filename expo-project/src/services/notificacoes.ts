
import { Platform } from 'react-native';
import Constants from 'expo-constants';

// ==========================================
// CONFIGURAÇÃO DAS NOTIFICAÇÕES
// ==========================================

export const CANAL_NOTIFICACOES = 'ordens-servico';

// ==========================================
// CONFIGURAR CANAL SONORO
// ==========================================

export async function configurarNotificacoes() {

  // Não executar notificações nativas no navegador.
  if (Platform.OS !== 'android') {
    return false;
  }

  const Notifications = await import(
    'expo-notifications'
  );

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  await Notifications.setNotificationChannelAsync(
    CANAL_NOTIFICACOES,
    {
      name: 'Ordens de Serviço',
      description: 'Avisos e atualizações de ordens de serviço',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0d47a1',
      sound: 'default',
      enableVibrate: true,
      enableLights: true,
    }
  );

  return true;
}

// ==========================================
// SOLICITAR PERMISSÃO
// ==========================================

export async function solicitarPermissaoNotificacoes():
  Promise<boolean> {

  if (!(await configurarNotificacoes())) {
    return false;
  }

  const Notifications = await import(
    'expo-notifications'
  );

  let permissao =
    await Notifications.getPermissionsAsync();

  if (!permissao.granted && permissao.canAskAgain) {

    permissao =
      await Notifications.requestPermissionsAsync();
  }

  return permissao.granted;
}

// ==========================================
// OBTER TOKEN DO DISPOSITIVO
// ==========================================

export async function registrarNotificacoes():
  Promise<string | null> {

  if (Platform.OS !== 'android') {
    return null;
  }

  const permitido =
    await solicitarPermissaoNotificacoes();

  if (!permitido) {
    return null;
  }

  const Notifications = await import(
    'expo-notifications'
  );

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    throw new Error(
      'Identificador do projeto EAS não encontrado.'
    );
  }

  const resultado =
    await Notifications.getExpoPushTokenAsync({
      projectId,
    });

  return resultado.data;
}

// ==========================================
// TESTAR NOTIFICAÇÃO SONORA LOCAL
// ==========================================

export async function testarNotificacao():
  Promise<boolean> {

  const permitido =
    await solicitarPermissaoNotificacoes();

  if (!permitido) {
    return false;
  }

  const Notifications = await import(
    'expo-notifications'
  );

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Infra System',
      body: 'Teste de notificação sonora realizado com sucesso!',
      sound: 'default',
      data: {
        tipo: 'teste',
      },
    },
    trigger: {
      channelId: CANAL_NOTIFICACOES,
    },
  });

  return true;
}
