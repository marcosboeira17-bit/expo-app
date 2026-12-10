import { Directory, File, Paths } from 'expo-file-system';
import { obterToken } from './auth';

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

// ==========================================
// MAPA DE RUAS
// ==========================================
// As ruas ficam guardadas no celular depois do primeiro
// download, então o mapa abre mesmo sem internet.
// Dados: © colaboradores do OpenStreetMap (ODbL).

export type CidadeMapa = {
  id: number;
  nome: string;
  uf: string;
  totalRuas: number;
  totalBairros: number;
  versao: string;
  bbox: [number, number, number, number];
};

export type ListaCidades = {
  cidades: CidadeMapa[];
  // true quando a lista veio do celular por falta de internet.
  offline: boolean;
};

function pasta(): Directory {
  const dir = new Directory(Paths.document, 'mapa');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function arquivo(nome: string): File {
  return new File(pasta(), nome);
}

async function gravar(nome: string, texto: string): Promise<void> {
  const f = arquivo(nome);
  f.create({ overwrite: true, intermediates: true });
  await f.write(texto);
}

async function lerSeExistir(nome: string): Promise<string | null> {
  const f = arquivo(nome);
  return f.exists ? await f.text() : null;
}

async function cabecalhos(): Promise<Record<string, string>> {
  const token = await obterToken();
  if (!token) throw new Error('Usuário não autenticado.');
  return { Accept: 'application/json', Authorization: `Bearer ${token}` };
}

// Lista as cidades; sem internet usa a última lista salva.
export async function listarCidades(): Promise<ListaCidades> {
  try {
    const resposta = await fetch(`${API_URL}/api/mapa/cidades`, {
      headers: await cabecalhos(),
    });

    if (resposta.status === 401) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    if (!resposta.ok) {
      throw new Error(`Erro ao buscar o mapa (${resposta.status}).`);
    }

    const texto = await resposta.text();
    const cidades = JSON.parse(texto) as CidadeMapa[];
    await gravar('cidades.json', texto).catch(() => undefined);
    return { cidades, offline: false };
  } catch (erro) {
    const salvo = await lerSeExistir('cidades.json').catch(() => null);
    if (salvo) return { cidades: JSON.parse(salvo) as CidadeMapa[], offline: true };
    throw erro;
  }
}

// Caixas de fibra (CTO, FTTB, torres) em GeoJSON, como texto.
// Usa o ETag para não baixar de novo quando nada mudou; sem internet usa o arquivo salvo.
export async function obterCaixas(): Promise<{ texto: string; antigo: boolean }> {
  const salvo = await lerSeExistir('caixas.json').catch(() => null);
  const etag = await lerSeExistir('caixas.etag').catch(() => null);

  try {
    const headers = await cabecalhos();
    if (salvo && etag) headers['If-None-Match'] = etag;

    const resposta = await fetch(`${API_URL}/api/mapa/caixas`, { headers });
    if (resposta.status === 304 && salvo) return { texto: salvo, antigo: false };
    if (!resposta.ok) throw new Error(`Erro ao baixar as caixas (${resposta.status}).`);

    const texto = await resposta.text();
    await gravar('caixas.json', texto);
    const novoEtag = resposta.headers.get('ETag');
    if (novoEtag) await gravar('caixas.etag', novoEtag);
    return { texto, antigo: false };
  } catch (erro) {
    if (salvo) return { texto: salvo, antigo: true };
    throw erro;
  }
}

// Retorna o GeoJSON da cidade como texto.
// Usa o arquivo salvo quando a versão é a mesma ou quando não há internet.
export async function obterRuasCidade(cidade: CidadeMapa): Promise<{ texto: string; antigo: boolean }> {
  const nomeDados = `cidade-${cidade.id}.json`;
  const nomeVersao = `cidade-${cidade.id}.versao`;

  const versaoSalva = await lerSeExistir(nomeVersao).catch(() => null);
  if (versaoSalva === cidade.versao) {
    const salvo = await lerSeExistir(nomeDados).catch(() => null);
    if (salvo) return { texto: salvo, antigo: false };
  }

  try {
    const resposta = await fetch(`${API_URL}/api/mapa/cidades/${cidade.id}/geojson`, {
      headers: await cabecalhos(),
    });
    if (!resposta.ok) throw new Error(`Erro ao baixar ${cidade.nome} (${resposta.status}).`);

    const texto = await resposta.text();
    await gravar(nomeDados, texto);
    await gravar(nomeVersao, cidade.versao);
    return { texto, antigo: false };
  } catch (erro) {
    const salvo = await lerSeExistir(nomeDados).catch(() => null);
    if (salvo) return { texto: salvo, antigo: true };
    throw erro;
  }
}
