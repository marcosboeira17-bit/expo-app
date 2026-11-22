
import { obterToken } from './auth';

// ==========================================
// CONFIGURAÇÃO DA API INFRA SYSTEM
// ==========================================

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

// ==========================================
// MODELO DE ORDEM DE SERVIÇO
// ==========================================

export type OrdemServico = {
  id: number;
  titulo: string;
  localServico: string;
  descricao: string;
  prioridade: string;
  status: string;
  dataAbertura: string;
  dataConclusao: string | null;
  observacoes: string | null;
  tecnicoResponsavelId: number | null;
  operadorId: number | null;
  projetistaId: number | null;
};

// ==========================================
// FUNÇÃO AUXILIAR DE AUTENTICAÇÃO
// ==========================================

async function obterHeaders() {
  const token = await obterToken();

  if (!token) {
    throw new Error(
      'Sessão não encontrada. Faça login novamente.'
    );
  }

  return {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

// ==========================================
// TRATAMENTO DE ERROS DA API
// ==========================================

async function verificarResposta(
  resposta: Response
) {
  if (resposta.status === 401) {
    throw new Error(
      'Sessão expirada ou inválida. Faça login novamente.'
    );
  }

  if (resposta.status === 403) {
    throw new Error(
      'Você não tem permissão para acessar este recurso.'
    );
  }

  if (resposta.status === 404) {
    throw new Error(
      'Ordem de serviço não encontrada.'
    );
  }

  if (!resposta.ok) {
    throw new Error(
      `Erro ao consultar a API. HTTP ${resposta.status}`
    );
  }
}

// ==========================================
// GET - LISTAR ORDENS DE SERVIÇO
// ==========================================
// Endpoint: GET /api/ordensservico
// Retorna todas as ordens não arquivadas
// ==========================================

export async function buscarOrdensServico():
  Promise<OrdemServico[]> {

  const headers = await obterHeaders();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico`,
    {
      method: 'GET',
      headers,
    }
  );

  await verificarResposta(resposta);

  const dados: unknown = await resposta.json();

  if (!Array.isArray(dados)) {
    throw new Error(
      'A API retornou uma lista de ordens inválida.'
    );
  }

  return dados as OrdemServico[];
}

// ==========================================
// GET - CONSULTAR ORDEM POR ID
// ==========================================
// Endpoint: GET /api/ordensservico/{id}
// Retorna os detalhes de uma ordem
// ==========================================

export async function buscarOrdemPorId(
  id: number
): Promise<OrdemServico> {

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(
      'Identificador da ordem de serviço inválido.'
    );
  }

  const headers = await obterHeaders();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/${id}`,
    {
      method: 'GET',
      headers,
    }
  );

  await verificarResposta(resposta);

  const dados: unknown = await resposta.json();

  if (
    dados === null ||
    typeof dados !== 'object' ||
    Array.isArray(dados) ||
    typeof (dados as OrdemServico).id !== 'number'
  ) {
    throw new Error(
      'A API retornou dados inválidos para esta ordem.'
    );
  }

  return dados as OrdemServico;

}

export type CriarOrdemServico = {
  titulo: string;
  localServico: string;
  descricao: string;
  prioridade: number;
  observacoes: string;
  tipoServico: number | null;
  rede: string | null;
  caixa: string | null;
  dataEntrega: string | null;
  turnoEntrega: number | null;
  tecnicoResponsavelId: number | null;
};

export type Tecnico = {
  id: number;
  nome: string;
};

export async function buscarTecnicos(): Promise<Tecnico[]> {
  const token = await obterToken();

  if (!token) {
    throw new Error('Sessão não encontrada. Faça login novamente.');
  }

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/tecnicos`,
    {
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
      `Erro ao consultar técnicos: HTTP ${resposta.status}`
    );
  }

  const dados: unknown = await resposta.json();

  if (!Array.isArray(dados)) {
    throw new Error('Resposta inválida ao consultar técnicos.');
  }

  return dados as Tecnico[];
}

export async function criarOrdemServico(
  dados: CriarOrdemServico
): Promise<{
  mensagem: string;
  id: number;
  titulo: string;
  status: string;
}> {
  const token = await obterToken();

  if (!token) {
    throw new Error('Sessão não encontrada. Faça login novamente.');
  }

  const resposta = await fetch(
    `${API_URL}/api/ordensservico`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(dados),
    }
  );

  if (resposta.status === 401) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (resposta.status === 403) {
    throw new Error(
      'Seu usuário não possui permissão para criar ordens de serviço.'
    );
  }

  const resultado = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    throw new Error(
      resultado?.mensagem ??
      resultado?.title ??
      `Erro ao cadastrar O.S.: HTTP ${resposta.status}`
    );
  }

  return resultado;
}


import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';

export async function enviarFotoOrdem(
  ordemId: number,
  foto: ImagePickerAsset
): Promise<void> {
  const token = await obterToken();

  if (!token) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  const formData = new FormData();

  const nome = foto.fileName ??
    `foto-${Date.now()}.jpg`;

  const tipo = foto.mimeType ?? 'image/jpeg';

  if (Platform.OS === 'web') {
    // No navegador, convertemos a imagem em Blob.
    const respostaArquivo = await fetch(foto.uri);
    if (!respostaArquivo.ok) {
      throw new Error('Não foi possível ler a imagem.');
    }

    const blob = await respostaArquivo.blob();

    formData.append('arquivo', blob, nome);
  } else {
    // No Android/iOS, o React Native utiliza URI.
    formData.append('arquivo', {
      uri: foto.uri,
      name: nome,
      type: tipo,
    } as any);
  }

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/${ordemId}/fotos`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      body: formData,
    }
  );

  if (resposta.status === 401) {
    throw new Error('Sessão expirada.');
  }

  if (resposta.status === 403) {
    throw new Error('Sem permissão para enviar fotografias.');
  }

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(
      erro?.mensagem ??
      erro?.title ??
      `Erro ao enviar fotografia: HTTP ${resposta.status}`
    );
  }
}

