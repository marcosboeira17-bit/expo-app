import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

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

// REMOVER TOKEN JWT - LOGOUT
export async function removerToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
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

  return {
    id,
    nome: dados.nome,
    email: dados.email,
    telefone: dados.telefone,
    funcao: dados.funcao,
    administrador: dados.administrador,
    ativo: dados.ativo,
    funcoes: dados.funcoes,
  };
}
