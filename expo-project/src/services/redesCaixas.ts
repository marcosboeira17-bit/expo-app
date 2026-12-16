import { obterToken } from './auth';
import { comCopiaLocal } from './dadosOffline';

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

// ==========================================
// REDES E CAIXAS DO MAPA (para a O.S.)
// ==========================================
// Endpoint: GET /api/mapa/redes-caixas
// Lista as redes e caixas importadas no mapa. Os campos Rede e Caixa
// da O.S. só aceitam um item desta lista (o servidor confere de novo).

// Cada rede e caixa tem a cidade (Taquara/Parobé): o "Local do serviço" da O.S.
// é a cidade, e só as redes dela aparecem.

export type RedeMapa = { nome: string; olt: string | null; caixas: number; cidade: string | null };
export type CaixaMapa = { nome: string; rede: string | null; endereco: string | null; cidade: string | null };
export type RedesCaixas = { cidades: string[]; redes: RedeMapa[]; caixas: CaixaMapa[] };

// Usada enquanto a lista do servidor não chega (ou servidor antigo sem cidades).
export const CIDADES_OS = ['Taquara', 'Parobé'];

let cache: RedesCaixas | null = null;

// Sem internet usa a última lista guardada no celular (Nova O.S. offline).
export async function buscarRedesCaixas(forcar = false): Promise<RedesCaixas> {
  if (cache && !forcar) return cache;
  cache = await comCopiaLocal('redes-caixas', buscarRedesCaixasServidor);
  return cache;
}

async function buscarRedesCaixasServidor(): Promise<RedesCaixas> {
  const token = await obterToken();
  if (!token) throw new Error('Sessão não encontrada. Faça login novamente.');

  const resposta = await fetch(`${API_URL}/api/mapa/redes-caixas`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (resposta.status === 401) throw new Error('Sessão expirada. Faça login novamente.');
  if (!resposta.ok) throw new Error(`Não foi possível carregar as redes e caixas (HTTP ${resposta.status}).`);

  const dados = await resposta.json();
  return {
    cidades: Array.isArray(dados.cidades) && dados.cidades.length > 0 ? dados.cidades : CIDADES_OS,
    redes: ((dados.redes ?? []) as RedeMapa[]).map(r => ({ ...r, cidade: r.cidade ?? null })),
    caixas: ((dados.caixas ?? []) as (string | null)[][]).map(c => ({
      nome: c[0] ?? '',
      rede: c[1] ?? null,
      endereco: c[2] ?? null,
      cidade: c[3] ?? null,
    })),
  };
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

// Cidade da lista com a grafia certa ("parobe" -> "Parobé"), ou null para texto livre (O.S. antiga).
export function cidadeDaLista(texto: string | null | undefined, cidades: string[] = CIDADES_OS): string | null {
  const k = chaveBusca(texto);
  if (!k) return null;
  return cidades.find(c => chaveBusca(c) === k) ?? null;
}

// A rede/caixa é da cidade? Sem cidade escolhida ou item sem cidade, vale.
export function daCidade(item: { cidade: string | null }, cidade: string | null): boolean {
  return !cidade || !item.cidade || chaveBusca(item.cidade) === chaveBusca(cidade);
}
