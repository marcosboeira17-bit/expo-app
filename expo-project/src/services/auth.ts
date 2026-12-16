import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { gravarDados, lerDados } from './dadosOffline';
import { vincularDispositivo, desvincularDispositivo, limparNotificacoesLocais, type ResultadoNotificacoes } from './notificacoes';

const TOKEN_KEY = 'infra_system_token';
const API_URL = 'https://marcosboeira-001-site1.ltempurl.com';

export type PerfilUsuario = {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  funcao: string;
  administrador: boolean;
  ativo: boolean;
  funcoes: string[];
};

export class SessaoInvalidaError extends Error {
  constructor(mensagem = 'Sessão expirada ou inválida. Faça login novamente.') {
    super(mensagem);
    this.name = 'SessaoInvalidaError';
  }
}

// SALVAR TOKEN JWT
export async function salvarToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage === 'undefined') {
      throw new Error('Armazenamento da sessão indisponível.');
    }
    sessionStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

// OBTER TOKEN JWT
export async function obterToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage === 'undefined') return null;
    return sessionStorage.getItem(TOKEN_KEY);
  }
  return await SecureStore.getItemAsync(TOKEN_KEY);
}

// Serializa o registro e a saída para não cadastrar um aparelho depois do logout.
let operacaoPush: Promise<ResultadoNotificacoes> | null = null;
let encerrandoSessao = false;

export function sincronizarNotificacoes(): Promise<ResultadoNotificacoes> {
  if (Platform.OS !== 'android' || encerrandoSessao) return Promise.resolve('indisponivel');
  if (operacaoPush) return operacaoPush;
  operacaoPush = (async () => {
    const jwt = await obterToken();
    if (!jwt || encerrandoSessao) return 'indisponivel';
    return await vincularDispositivo(jwt);
  })().finally(() => { operacaoPush = null; });
  return operacaoPush;
}

// REMOVER TOKEN JWT - LOGOUT
export async function removerToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(TOKEN_KEY);
    return;
  }
  encerrandoSessao = true;
  try {
    // Para de compartilhar a localização (precisa do token para sair do mapa).
    await import('./localizacaoTecnicos')
      .then((m) => m.desligarCompartilhamento())
      .catch(() => undefined);
    if (operacaoPush) await operacaoPush.catch(() => undefined);
    const jwt = await obterToken();
    if (jwt) {
      try {
        await desvincularDispositivo(jwt);
      } catch {
        // O logout local continua disponível sem rede ou com JWT vencido.
        // O vínculo no servidor poderá permanecer até o próximo registro.
        console.warn('Não foi possível desvincular o dispositivo no servidor.');
      }
    }
    await limparNotificacoesLocais().catch(() => undefined);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } finally {
    encerrandoSessao = false;
  }
}

// GET /api/auth/me - PERFIL DO USUÁRIO AUTENTICADO
export async function buscarPerfilUsuario(): Promise<PerfilUsuario> {
  const token = await obterToken();
  if (!token) throw new SessaoInvalidaError();

  const resposta = await fetch(`${API_URL}/api/auth/me`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  const dados = await resposta.json().catch(() => null);
  const mensagem = typeof dados?.mensagem === 'string'
    ? dados.mensagem : null;

  if (resposta.status === 401 || resposta.status === 403) {
    throw new SessaoInvalidaError(mensagem ?? undefined);
  }
  if (!resposta.ok) {
    throw new Error(mensagem ?? `Erro ao consultar o perfil. HTTP ${resposta.status}`);
  }

  const id = typeof dados?.id === 'string' || typeof dados?.id === 'number'
    ? Number(dados.id) : NaN;

  if (!dados || !Number.isInteger(id) || id <= 0 ||
      typeof dados.nome !== 'string' || typeof dados.email !== 'string' ||
      typeof dados.funcao !== 'string' ||
      typeof dados.administrador !== 'boolean' || typeof dados.ativo !== 'boolean' ||
      (dados.telefone !== null && typeof dados.telefone !== 'string') ||
      !Array.isArray(dados.funcoes) ||
      !dados.funcoes.every((funcao: unknown) => typeof funcao === 'string')) {
    throw new Error('A API retornou um perfil inválido. Confira se o servidor foi atualizado.');
  }
  if (!dados.ativo) throw new SessaoInvalidaError('Conta inativa.');

  const perfil: PerfilUsuario = {
    id,
    nome: dados.nome,
    email: dados.email,
    telefone: dados.telefone,
    funcao: dados.funcao,
    administrador: dados.administrador,
    ativo: dados.ativo,
    funcoes: dados.funcoes,
  };
  // Guardado para saber, sem internet, se quem usa o app é técnico.
  void gravarDados('perfil', perfil);
  return perfil;
}

// Último perfil que veio do servidor (funciona sem internet).
export async function perfilGuardado(): Promise<PerfilUsuario | null> {
  return (await lerDados<PerfilUsuario>('perfil'))?.dados ?? null;
}
