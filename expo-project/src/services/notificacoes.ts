import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

export const CANAL_NOTIFICACOES = 'ordens-servico';
const API_URL = 'https://marcosboeira-001-site1.ltempurl.com';
const PUSH_KEY = 'infra_system_push_token';
export type ResultadoNotificacoes = 'registrado' | 'sem-permissao' | 'indisponivel';

export async function configurarNotificacoes(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const Notifications = await import('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  await Notifications.setNotificationChannelAsync(CANAL_NOTIFICACOES, {
    name: 'Ordens de Serviço',
    description: 'Avisos e atualizações de ordens de serviço',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#0d47a1',
    sound: 'default',
    enableVibrate: true,
    enableLights: true,
  });
  return true;
}

export async function solicitarPermissaoNotificacoes(): Promise<boolean> {
  if (!(await configurarNotificacoes())) return false;
  const Notifications = await import('expo-notifications');
  let permissao = await Notifications.getPermissionsAsync();
  if (!permissao.granted && permissao.canAskAgain) {
    permissao = await Notifications.requestPermissionsAsync();
  }
  return permissao.granted;
}

export async function registrarNotificacoes(): Promise<string | null> {
  if (!(await solicitarPermissaoNotificacoes())) return null;
  const Notifications = await import('expo-notifications');
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Identificador do projeto EAS não encontrado.');
  const resultado = await Notifications.getExpoPushTokenAsync({ projectId });
  return resultado.data;
}

async function enviarVinculo(acao: 'registrar' | 'desregistrar', jwt: string, expoPushToken: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const resposta = await fetch(`${API_URL}/api/notificacoes/dispositivos/${acao}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ expoPushToken }),
      signal: controller.signal,
    });
    if (!resposta.ok) {
      // Nunca registrar o JWT ou o token push no console.
      throw new Error(`Não foi possível ${acao} o dispositivo. HTTP ${resposta.status}.`);
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function vincularDispositivo(jwt: string): Promise<ResultadoNotificacoes> {
  if (Platform.OS !== 'android') return 'indisponivel';
  const push = await registrarNotificacoes();
  if (!push) return 'sem-permissao';
  const anterior = await SecureStore.getItemAsync(PUSH_KEY);
  if (anterior && anterior !== push) {
    await enviarVinculo('desregistrar', jwt, anterior);
  }
  // Guarda antes da requisição para permitir desvincular mesmo se a resposta se perder.
  await SecureStore.setItemAsync(PUSH_KEY, push);
  await enviarVinculo('registrar', jwt, push);
  return 'registrado';
}

export async function desvincularDispositivo(jwt: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  const push = await SecureStore.getItemAsync(PUSH_KEY);
  if (!push) return;
  await enviarVinculo('desregistrar', jwt, push);
  await SecureStore.deleteItemAsync(PUSH_KEY);
}

export async function limparNotificacoesLocais(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await import('expo-notifications');
  await Notifications.dismissAllNotificationsAsync();
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function testarNotificacao(): Promise<boolean> {
  if (!(await solicitarPermissaoNotificacoes())) return false;
  const Notifications = await import('expo-notifications');
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Infra System', body: 'Teste de aviso sonoro do SI.', sound: 'default', data: { tipo: 'teste' } },
    trigger: { channelId: CANAL_NOTIFICACOES },
  });
  return true;
}
