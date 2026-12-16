import {
  ImageSourcePropType,
  Platform,
} from 'react-native';

import { File, Paths } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { obterToken } from './auth';

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

// ==========================================
// MODELO DE FOTOGRAFIA
// ==========================================

export type FotoOrdemServico = {
  id: number;
  ordemServicoId: number;
  nomeArquivo: string;
  descricao: string | null;
  dataEnvio: string;
  tipoConteudo: string | null;
  usuarioEnvioId: number | null;
  usuarioEnvioNome: string | null;
  urlArquivo: string;
};

// ==========================================
// AUTENTICAÇÃO JWT
// ==========================================

async function autenticar(): Promise<string> {
  const token = await obterToken();

  if (!token) {
    throw new Error(
      'Sessão não encontrada. Faça login novamente.'
    );
  }

  return token;
}

// ==========================================
// TRATAMENTO DE ERROS HTTP
// ==========================================

async function verificarResposta(
  resposta: {
    status: number;
    ok: boolean;
    text(): Promise<string>;
  }
): Promise<void> {

  if (resposta.status === 401) {
    throw new Error(
      'Sessão expirada ou inválida. Faça login novamente.'
    );
  }

  if (resposta.status === 403) {
    throw new Error(
      'Você não possui permissão para acessar fotografias.'
    );
  }

  if (resposta.status === 404) {
    throw new Error(
      'Fotografia ou ordem de serviço não encontrada.'
    );
  }

  if (resposta.status === 413) {
    throw new Error(
      'A fotografia excede o tamanho permitido pelo servidor.'
    );
  }

  if (!resposta.ok) {
    const texto = await resposta.text().catch(() => '');

    let mensagem = '';

    try {
      const dados = JSON.parse(texto);

      mensagem =
        dados?.mensagem ??
        dados?.title ??
        '';
    } catch {
      // Resposta sem JSON.
    }

    throw new Error(
      mensagem ||
      `Erro na API de fotografias: HTTP ${resposta.status}`
    );
  }
}

// ==========================================
// VALIDAR IDENTIFICADOR
// ==========================================

function validarId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Identificador inválido.');
  }
}

// ==========================================
// IDENTIFICAR EXTENSÃO DA IMAGEM
// ==========================================

function obterExtensao(tipo: string): string {
  switch (tipo.toLowerCase()) {
    case 'image/png':
      return 'png';

    case 'image/webp':
      return 'webp';

    case 'image/gif':
      return 'gif';

    case 'image/heic':
      return 'heic';

    case 'image/heif':
      return 'heif';

    default:
      return 'jpg';
  }
}

// ==========================================
// GET - LISTAR FOTOGRAFIAS DA O.S.
// ==========================================

export async function listarFotos(
  ordemServicoId: number
): Promise<FotoOrdemServico[]> {

  validarId(ordemServicoId);

  const token = await autenticar();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/${ordemServicoId}/fotos`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );

  await verificarResposta(resposta);

  const dados: unknown = await resposta.json();

  if (!Array.isArray(dados)) {
    throw new Error(
      'A API retornou uma lista de fotografias inválida.'
    );
  }

  return dados as FotoOrdemServico[];
}

// ==========================================
// GET - RECUPERAR IMAGEM AUTENTICADA
// ==========================================

export async function obterFonteFoto(
  fotoId: number
): Promise<ImageSourcePropType> {

  validarId(fotoId);

  const token = await autenticar();

  const url =
    `${API_URL}/api/ordensservico/fotos/${fotoId}/arquivo`;

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'image/*',
  };

  // ========================================
  // EXPO WEB
  // ========================================

  if (Platform.OS === 'web') {

    const resposta = await fetch(url, {
      method: 'GET',
      headers,
    });

    await verificarResposta(resposta);

    const blob = await resposta.blob();

    if (!blob.type.startsWith('image/')) {
      throw new Error(
        'O servidor não retornou uma imagem válida.'
      );
    }

    return {
      uri: URL.createObjectURL(blob),
    };
  }

  // ========================================
  // ANDROID / IOS
  // ========================================

  const resposta = await expoFetch(url, {
    method: 'GET',
    headers,
  });

  await verificarResposta(resposta);

  const tipoConteudo = (
    resposta.headers.get('content-type') ?? ''
  ).split(';')[0].trim().toLowerCase();

  if (!tipoConteudo.startsWith('image/')) {
    throw new Error(
      `Formato inválido retornado pela API: ${
        tipoConteudo || 'desconhecido'
      }`
    );
  }

  const bytes = await resposta.bytes();

  if (bytes.length === 0) {
    throw new Error(
      'A fotografia retornada está vazia.'
    );
  }

  const extensao = obterExtensao(tipoConteudo);

  const arquivo = new File(
    Paths.cache,
    `infra-foto-${fotoId}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${extensao}`
  );

  try {
    arquivo.create({
      overwrite: true,
      intermediates: true,
    });

    await arquivo.write(bytes);

    return {
      uri: arquivo.uri,
    };

  } catch (erro) {

    try {
      if (arquivo.exists) {
        arquivo.delete();
      }
    } catch {
      // Ignora falha de limpeza.
    }

    throw erro;
  }
}

// ==========================================
// LIBERAR IMAGEM TEMPORÁRIA
// ==========================================

export function liberarFonteFoto(
  fonte: ImageSourcePropType
): void {

  if (
    typeof fonte !== 'object' ||
    fonte === null ||
    Array.isArray(fonte) ||
    !('uri' in fonte) ||
    typeof fonte.uri !== 'string'
  ) {
    return;
  }

  const uri = fonte.uri;

  // EXPO WEB
  if (Platform.OS === 'web') {
    if (uri.startsWith('blob:')) {
      URL.revokeObjectURL(uri);
    }

    return;
  }

  // ANDROID / IOS
  if (
    uri.startsWith('file://') &&
    uri.split('/').pop()?.startsWith('infra-foto-')
  ) {

    try {
      const arquivo = new File(uri);

      if (arquivo.exists) {
        arquivo.delete();
      }

    } catch (erro) {
      console.warn(
        'Não foi possível liberar a fotografia:',
        erro
      );
    }
  }
}

// ==========================================
// ANEXAR FOTOGRAFIA A UM FORMULÁRIO
// ==========================================
// Usado no envio avulso e na criação da O.S. (fotos junto).

export async function anexarFotoFormulario(
  formulario: FormData,
  campo: string,
  uri: string,
  nomeArquivo: string,
  tipoConteudo: string
): Promise<void> {

  if (!uri) {
    throw new Error(
      'Nenhuma fotografia foi selecionada.'
    );
  }

  // ========================================
  // EXPO WEB
  // ========================================

  if (Platform.OS === 'web') {

    const respostaArquivo = await fetch(uri);

    if (!respostaArquivo.ok) {
      throw new Error(
        'Não foi possível ler a fotografia selecionada.'
      );
    }

    const blob = await respostaArquivo.blob();

    formulario.append(
      campo,
      blob,
      nomeArquivo
    );

  } else {

    // ======================================
    // ANDROID / IOS - EXPO FILE SYSTEM
    // ======================================

    const arquivo = new File(uri);

    if (!arquivo.exists) {
      throw new Error(
        'O arquivo da fotografia não foi encontrado.'
      );
    }

    if (arquivo.size === 0) {
      throw new Error(
        'O arquivo da fotografia está vazio.'
      );
    }

    const nome =
      nomeArquivo ||
      `foto-${Date.now()}.${obterExtensao(tipoConteudo)}`;

    formulario.append(
      campo,
      arquivo,
      nome
    );
  }
}

// ==========================================
// POST - ENVIAR FOTOGRAFIA
// ==========================================

export async function enviarFoto(
  ordemServicoId: number,
  uri: string,
  nomeArquivo: string,
  tipoConteudo: string,
  descricao?: string,
  // Foto guardada sem internet: o servidor não grava duas vezes a mesma chave.
  chaveEnvio?: string
): Promise<void> {

  validarId(ordemServicoId);

  const token = await autenticar();

  const formulario = new FormData();
  if (chaveEnvio) formulario.append('chaveEnvio', chaveEnvio);

  await anexarFotoFormulario(
    formulario,
    'arquivo',
    uri,
    nomeArquivo,
    tipoConteudo
  );

  if (descricao?.trim()) {
    formulario.append(
      'descricao',
      descricao.trim()
    );
  }

  const requisicao =
    Platform.OS === 'web' ? fetch : expoFetch;

  const resposta = await requisicao(
    `${API_URL}/api/ordensservico/${ordemServicoId}/fotos`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      body: formulario,
    }
  );

  await verificarResposta(resposta);
}