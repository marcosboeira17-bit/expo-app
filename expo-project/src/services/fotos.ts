
import { ImageSourcePropType } from 'react-native';
import { obterToken } from './auth';

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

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

async function autenticar(): Promise<string> {
  const token = await obterToken();

  if (!token) {
    throw new Error(
      'Sessão não encontrada. Faça login novamente.'
    );
  }

  return token;
}

function verificarResposta(resposta: Response) {
  if (resposta.status === 401) {
    throw new Error(
      'Sessão expirada. Faça login novamente.'
    );
  }

  if (resposta.status === 403) {
    throw new Error(
      'Você não possui permissão para acessar fotografias.'
    );
  }

  if (!resposta.ok) {
    throw new Error(
      `Erro na API de fotografias: HTTP ${resposta.status}`
    );
  }
}

// LISTAR FOTOS DA ORDEM DE SERVIÇO
export async function listarFotos(
  ordemServicoId: number
): Promise<FotoOrdemServico[]> {
  const token = await autenticar();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/${ordemServicoId}/fotos`,
    {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );

  verificarResposta(resposta);

  const dados: unknown = await resposta.json();

  if (!Array.isArray(dados)) {
    throw new Error('Lista de fotografias inválida.');
  }

  return dados as FotoOrdemServico[];
}

// GERAR FONTE AUTENTICADA PARA A IMAGEM
export async function obterFonteFoto(
  fotoId: number
): Promise<ImageSourcePropType> {
  const token = await autenticar();

  return {
    uri: `${API_URL}/api/ordensservico/fotos/${fotoId}/arquivo`,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
}

// ENVIAR FOTOGRAFIA PARA O SQL SERVER
export async function enviarFoto(
  ordemServicoId: number,
  uri: string,
  nomeArquivo: string,
  tipoConteudo: string,
  descricao?: string
) {
  const token = await autenticar();

  const formulario = new FormData();

  formulario.append('arquivo', {
    uri,
    name: nomeArquivo,
    type: tipoConteudo,
  } as any);

  if (descricao?.trim()) {
    formulario.append('descricao', descricao.trim());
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

  return resposta.json();
}
