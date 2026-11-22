
import {
  ImageSourcePropType,
  Platform,
} from 'react-native';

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

function verificarResposta(resposta: Response): void {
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

  if (!resposta.ok) {
    throw new Error(
      `Erro na API de fotografias: HTTP ${resposta.status}`
    );
  }
}

// ==========================================
// VALIDAR IDENTIFICADOR
// ==========================================

function validarId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(
      'Identificador inválido.'
    );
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

  verificarResposta(resposta);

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

  // ANDROID / IOS
  if (Platform.OS !== 'web') {
    return {
      uri: url,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  }

  // EXPO WEB
  // Busca a imagem usando o token JWT.
  const resposta = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  verificarResposta(resposta);

  const blob = await resposta.blob();

  if (!blob.type.startsWith('image/')) {
    throw new Error(
      'O servidor não retornou uma imagem válida.'
    );
  }

  // Cria uma URL temporária para exibição.
  return {
    uri: URL.createObjectURL(blob),
  };
}

// ==========================================
// LIBERAR IMAGEM TEMPORÁRIA DA WEB
// ==========================================

export function liberarFonteFoto(
  fonte: ImageSourcePropType
): void {
  if (Platform.OS !== 'web') {
    return;
  }

  if (
    typeof fonte === 'object' &&
    fonte !== null &&
    !Array.isArray(fonte) &&
    'uri' in fonte &&
    typeof fonte.uri === 'string' &&
    fonte.uri.startsWith('blob:')
  ) {
    URL.revokeObjectURL(fonte.uri);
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
  descricao?: string
): Promise<void> {
  validarId(ordemServicoId);

  const token = await autenticar();

  const formulario = new FormData();

  // EXPO WEB
  if (Platform.OS === 'web') {
    const respostaArquivo = await fetch(uri);

    if (!respostaArquivo.ok) {
      throw new Error(
        'Não foi possível ler a fotografia selecionada.'
      );
    }

    const blob = await respostaArquivo.blob();

    formulario.append(
      'arquivo',
      blob,
      nomeArquivo
    );
  } else {
    // ANDROID / IOS
    formulario.append(
      'arquivo',
      {
        uri,
        name: nomeArquivo,
        type: tipoConteudo,
      } as any
    );
  }

  if (descricao?.trim()) {
    formulario.append(
      'descricao',
      descricao.trim()
    );
  }

  const resposta = await fetch(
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

  verificarResposta(resposta);
}
