import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';

import { obterToken } from './auth';

const API_URL = 'https://marcosboeira-001-site1.ltempurl.com';

// ==========================================
// LOCALIZAÇÃO DOS TÉCNICOS
// ==========================================
// Com "Compartilhar minha localização" ligado, o celular do técnico manda a
// posição para o servidor a cada minuto, mesmo com o app fechado (serviço do
// Android com notificação fixa). Só técnicos enviam e veem os colegas no mapa.
// O servidor guarda só a última posição; com mais de 15 min ela some do mapa.

export const TAREFA_LOCALIZACAO = 'infra-compartilhar-localizacao';
const PREFERENCIA = 'infra_compartilhar_localizacao';

export type ColegaTecnico = {
  usuarioId: number;
  nome: string;
  latitude: number;
  longitude: number;
  precisao: number | null;
  data: string; // ISO (UTC)
};

export class SemPermissaoError extends Error {}

async function enviarPosicao(posicao: Location.LocationObject): Promise<void> {
  const token = await obterToken();
  if (!token) {
    await pararAtualizacoes();
    return;
  }
  const resposta = await fetch(`${API_URL}/api/localizacao-tecnicos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      latitude: Number(posicao.coords.latitude.toFixed(7)),
      longitude: Number(posicao.coords.longitude.toFixed(7)),
      precisao: posicao.coords.accuracy != null ? Math.round(posicao.coords.accuracy) : null,
      data: new Date(posicao.timestamp).toISOString(),
    }),
  });
  // Saiu do sistema ou deixou de ser técnico: para de mandar.
  if (resposta.status === 401 || resposta.status === 403) {
    await pararAtualizacoes();
    await SecureStore.deleteItemAsync(PREFERENCIA).catch(() => undefined);
  }
}

// A tarefa precisa ser definida no carregamento do app (importado no _layout).
if (Platform.OS === 'android' && !TaskManager.isTaskDefined(TAREFA_LOCALIZACAO)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TAREFA_LOCALIZACAO, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;
    const maisRecente = data.locations.reduce((a, b) => (b.timestamp > a.timestamp ? b : a));
    try {
      await enviarPosicao(maisRecente);
    } catch {
      // Sem internet: a próxima posição vai no próximo minuto.
    }
  });
}

async function pararAtualizacoes(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(TAREFA_LOCALIZACAO).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(TAREFA_LOCALIZACAO).catch(() => undefined);
  }
}

async function iniciarAtualizacoes(): Promise<void> {
  await Location.startLocationUpdatesAsync(TAREFA_LOCALIZACAO, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 60_000,
    distanceInterval: 0,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Compartilhando sua localização',
      notificationBody: 'Os outros técnicos veem você no mapa. Desligue no Mapa do app.',
      notificationColor: '#0d47a1',
      killServiceOnDestroy: false,
    },
  });
}

export async function compartilhamentoLigado(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  return (await SecureStore.getItemAsync(PREFERENCIA)) === '1';
}

// Liga o compartilhamento. Pede a localização "Permitir o tempo todo".
export async function ligarCompartilhamento(): Promise<void> {
  if (Platform.OS !== 'android') throw new Error('Disponível só no app Android.');

  const primeiro = await Location.requestForegroundPermissionsAsync();
  if (primeiro.status !== 'granted') {
    throw new SemPermissaoError('Permissão de localização negada. Libere a localização para o app nas configurações do celular.');
  }
  const segundo = await Location.requestBackgroundPermissionsAsync();
  if (segundo.status !== 'granted') {
    throw new SemPermissaoError('Para os colegas verem você com o app fechado, escolha "Permitir o tempo todo" na localização do app.');
  }
  const gps = await Location.hasServicesEnabledAsync().catch(() => true);
  if (!gps) throw new Error('O GPS (localização) do celular está desligado. Ligue e tente de novo.');

  await iniciarAtualizacoes();
  await SecureStore.setItemAsync(PREFERENCIA, '1');

  // Manda a primeira posição na hora, sem esperar o próximo minuto.
  Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
    .then(enviarPosicao)
    .catch(() => undefined);
}

// Desliga e tira o técnico do mapa na hora.
export async function desligarCompartilhamento(): Promise<void> {
  await SecureStore.deleteItemAsync(PREFERENCIA).catch(() => undefined);
  await pararAtualizacoes();
  const token = await obterToken();
  if (!token) return;
  await fetch(`${API_URL}/api/localizacao-tecnicos`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

// Ao abrir o app: se estava ligado (ex.: o celular reiniciou), liga de novo.
export async function retomarCompartilhamento(): Promise<void> {
  if (!(await compartilhamentoLigado())) return;
  if (!(await obterToken())) return;
  const permissao = await Location.getBackgroundPermissionsAsync().catch(() => null);
  if (permissao?.status !== 'granted') return;
  if (await Location.hasStartedLocationUpdatesAsync(TAREFA_LOCALIZACAO).catch(() => false)) return;
  await iniciarAtualizacoes().catch(() => undefined);
}

// Colegas técnicos com posição dos últimos 15 minutos (sem o próprio usuário).
export async function listarColegas(): Promise<ColegaTecnico[]> {
  const token = await obterToken();
  if (!token) return [];
  const resposta = await fetch(`${API_URL}/api/localizacao-tecnicos`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (resposta.status === 403 || resposta.status === 404) return [];
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  const dados = await resposta.json();
  if (!Array.isArray(dados)) return [];
  return dados.filter((c) =>
    c && typeof c.nome === 'string' && Number.isFinite(c.latitude) && Number.isFinite(c.longitude));
}
