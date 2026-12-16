
import { obterToken } from './auth';
import { comCopiaLocal } from './dadosOffline';

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

export type ResumoDashboard = {
  total: number;
  novas: number;
  emAndamento: number;
  concluidas: number;
  // O.S. rejeitadas pelo projetista (status Pendente).
  // Opcional: APIs antigas não enviam este campo.
  pendentes?: number;
};

// Sem internet: mostra os últimos números guardados no celular.
export async function buscarResumo(): Promise<ResumoDashboard> {
  return comCopiaLocal('resumo', buscarResumoServidor);
}

async function buscarResumoServidor():
  Promise<ResumoDashboard> {

  const token = await obterToken();

  if (!token) {
    throw new Error('Usuário não autenticado.');
  }

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/resumo`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (resposta.status === 401) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (!resposta.ok) {
    throw new Error(
      `Erro ao carregar dashboard: ${resposta.status}`
    );
  }

  return await resposta.json() as ResumoDashboard;
}
