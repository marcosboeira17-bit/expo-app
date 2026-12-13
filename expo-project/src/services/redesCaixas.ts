import { obterToken } from './auth';

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

// ==========================================
// REDES E CAIXAS DO MAPA (para a O.S.)
// ==========================================
// Endpoint: GET /api/mapa/redes-caixas
// Lista as redes e caixas importadas no mapa. Os campos Rede e Caixa
// da O.S. só aceitam um item desta lista (o servidor confere de novo).

export type RedeMapa = { nome: string; olt: string | null; caixas: number };
export type CaixaMapa = { nome: string; rede: string | null; endereco: string | null };
export type RedesCaixas = { redes: RedeMapa[]; caixas: CaixaMapa[] };

let cache: RedesCaixas | null = null;

export async function buscarRedesCaixas(forcar = false): Promise<RedesCaixas> {
  if (cache && !forcar) return cache;

  const token = await obterToken();
  if (!token) throw new Error('Sessão não encontrada. Faça login novamente.');

  const resposta = await fetch(`${API_URL}/api/mapa/redes-caixas`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (resposta.status === 401) throw new Error('Sessão expirada. Faça login novamente.');
  if (!resposta.ok) throw new Error(`Não foi possível carregar as redes e caixas (HTTP ${resposta.status}).`);

  const dados = await resposta.json();
  cache = {
    redes: (dados.redes ?? []) as RedeMapa[],
    caixas: ((dados.caixas ?? []) as (string | null)[][]).map(c => ({
      nome: c[0] ?? '',
      rede: c[1] ?? null,
      endereco: c[2] ?? null,
    })),
  };
  return cache;
}

// Comparação da pesquisa: sem acento, maiúsculas e espaços simples.
export function chaveBusca(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}
