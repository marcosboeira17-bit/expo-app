import { obterToken } from './auth';
import type { ImagePickerAsset } from 'expo-image-picker';
import { enviarFoto } from './fotos';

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
  // Nomes dos responsáveis (vêm em GET /api/ordensservico/{id})
  tecnicoResponsavelNome?: string | null;
  operadorNome?: string | null;
  projetistaNome?: string | null;
  // Rede e caixa da O.S.
  rede?: string | null;
  caixa?: string | null;
  // Localização (GPS) salva na O.S. - todos veem
  latitude?: number | null;
  longitude?: number | null;
  precisaoLocalizacao?: number | null;
  dataLocalizacao?: string | null;
  podeAlterarLocalizacao?: boolean;
  // Pendência marcada pelo projetista (status 'Pendente')
  observacaoPendencia?: string | null;
  dataPendencia?: string | null;
  // Técnico que concluiu pode editar até prazoEdicao (24h após concluir)
  podeEditar?: boolean;
  prazoEdicao?: string | null;
  servicoExecutado?: string | null;
  tecnicoExecutorId?: number | null;
  tecnicoExecutorNome?: string | null;
  podeConcluir?: boolean;
};

// ==========================================
// MODELO PARA CRIAR ORDEM DE SERVIÇO
// ==========================================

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
  // Localização opcional (GPS do celular)
  latitude?: number | null;
  longitude?: number | null;
  precisaoLocalizacao?: number | null;
};

// ==========================================
// MODELO DE TÉCNICO
// ==========================================

export type Tecnico = {
  id: number;
  nome: string;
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
// VALIDAR IDENTIFICADOR
// ==========================================

function validarId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(
      'Identificador da ordem de serviço inválido.'
    );
  }
}

// ==========================================
// TRATAMENTO DE ERROS DA API
// ==========================================

async function verificarResposta(
  resposta: Response
): Promise<void> {

  if (resposta.status === 401) {
    throw new Error(
      'Sessão expirada ou inválida. Faça login novamente.'
    );
  }

  if (resposta.status === 403) {
    const dados = await resposta.json().catch(() => null);
    throw new Error(
      dados?.mensagem ??
      'Você não tem permissão para acessar este recurso.'
    );
  }

  if (resposta.status === 404) {
    throw new Error(
      'Ordem de serviço ou recurso não encontrado.'
    );
  }

  if (resposta.status === 413) {
    throw new Error(
      'O arquivo excede o tamanho permitido pelo servidor.'
    );
  }

  if (!resposta.ok) {
    const dados = await resposta.json().catch(() => null);

    throw new Error(
      dados?.mensagem ??
      dados?.title ??
      `Erro ao consultar a API. HTTP ${resposta.status}`
    );
  }
}

// ==========================================
// GET - LISTAR ORDENS DE SERVIÇO
// ==========================================
// Endpoint: GET /api/ordensservico
// Arquivadas: GET /api/ordensservico?arquivadas=true
// ==========================================

export async function buscarOrdensServico(
  arquivadas = false
): Promise<OrdemServico[]> {

  const headers = await obterHeaders();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico${arquivadas ? '?arquivadas=true' : ''}`,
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
// ==========================================

export async function buscarOrdemPorId(
  id: number
): Promise<OrdemServico> {

  validarId(id);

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

// ==========================================
// PATCH - INICIAR ORDEM DE SERVIÇO
// ==========================================
// Endpoint: PATCH /api/ordensservico/{id}/iniciar
// ==========================================

export async function iniciarOrdemServico(
  id: number
): Promise<{
  mensagem: string;
  id: number;
  status: string;
  podeConcluir?: boolean;
}> {

  validarId(id);

  const headers = await obterHeaders();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/${id}/iniciar`,
    {
      method: 'PATCH',
      headers,
    }
  );

  await verificarResposta(resposta);

  const resultado = await resposta
    .json()
    .catch(() => null);

  if (
    !resultado ||
    resultado.id !== id ||
    resultado.status !== 'EmAndamento' ||
    typeof resultado.mensagem !== 'string'
  ) {
    throw new Error(
      'A API não confirmou o início da O.S. Atualize a tela.'
    );
  }

  return resultado;
}

// ==========================================
// PATCH - CONCLUIR ORDEM DE SERVIÇO
// ==========================================
export type ResultadoConclusao = {
  mensagem: string;
  id: number;
  status: 'Concluida';
  servicoExecutado: string;
  tecnicoExecutorId: number;
  tecnicoExecutorNome: string;
  dataConclusao: string;
  podeConcluir: false;
};

export async function concluirOrdemServico(
  id: number,
  servicoExecutado: string
): Promise<ResultadoConclusao> {
  validarId(id);
  const servico = servicoExecutado.trim();
  if (!servico) throw new Error('Informe o serviço executado.');

  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/concluir`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ servicoExecutado: servico }),
  });
  await verificarResposta(resposta);
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || resultado.id !== id || resultado.status !== 'Concluida' ||
      typeof resultado.mensagem !== 'string' ||
      typeof resultado.servicoExecutado !== 'string' ||
      !Number.isInteger(resultado.tecnicoExecutorId) || resultado.tecnicoExecutorId <= 0 ||
      typeof resultado.tecnicoExecutorNome !== 'string' ||
      typeof resultado.dataConclusao !== 'string' ||
      Number.isNaN(Date.parse(resultado.dataConclusao)) || resultado.podeConcluir !== false) {
    throw new Error('A API não confirmou o fechamento. Atualize a ordem antes de tentar novamente.');
  }
  return resultado;
}

// ==========================================
// PATCH - EDITAR O.S. CONCLUÍDA (até 24h)
// ==========================================
// Endpoint: PATCH /api/ordensservico/{id}/editar
// Só o técnico que concluiu, até 24h após a conclusão.
// ==========================================
export type EdicaoConclusao = {
  servicoExecutado: string;
  rede: string | null;
  caixa: string | null;
};

export type ResultadoEdicao = EdicaoConclusao & {
  mensagem: string;
  id: number;
  prazoEdicao: string | null;
};

export async function editarOrdemConcluida(
  id: number,
  dados: EdicaoConclusao
): Promise<ResultadoEdicao> {
  validarId(id);
  if (!dados.servicoExecutado.trim()) throw new Error('Informe o serviço executado.');

  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/editar`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  await verificarResposta(resposta);
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || resultado.id !== id || typeof resultado.mensagem !== 'string' ||
      typeof resultado.servicoExecutado !== 'string') {
    throw new Error('A API não confirmou a edição. Atualize a ordem.');
  }
  return resultado;
}

// ==========================================
// PATCH - SALVAR / REMOVER LOCALIZAÇÃO DA O.S.
// ==========================================
// Endpoint: PATCH /api/ordensservico/{id}/localizacao
// Envie latitude/longitude nulas para remover.
// ==========================================
export type LocalizacaoOrdem = {
  latitude: number | null;
  longitude: number | null;
  precisaoLocalizacao: number | null;
};

export type ResultadoLocalizacao = LocalizacaoOrdem & {
  mensagem: string;
  id: number;
  dataLocalizacao: string | null;
};

export async function salvarLocalizacaoOrdem(
  id: number,
  dados: LocalizacaoOrdem
): Promise<ResultadoLocalizacao> {
  validarId(id);
  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/localizacao`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  if (resposta.status === 404 || resposta.status === 405) {
    throw new Error('O servidor ainda não tem essa função. Peça para publicar a versão nova do sistema.');
  }
  await verificarResposta(resposta);
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || resultado.id !== id || typeof resultado.mensagem !== 'string') {
    throw new Error('A API não confirmou a localização. Atualize a ordem.');
  }
  return resultado;
}

// ==========================================
// GET - LISTAR TÉCNICOS
// ==========================================
// Endpoint: GET /api/ordensservico/tecnicos
// ==========================================

export async function buscarTecnicos():
  Promise<Tecnico[]> {

  const headers = await obterHeaders();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico/tecnicos`,
    {
      method: 'GET',
      headers,
    }
  );

  await verificarResposta(resposta);

  const dados: unknown = await resposta.json();

  if (!Array.isArray(dados)) {
    throw new Error(
      'Resposta inválida ao consultar técnicos.'
    );
  }

  return dados as Tecnico[];
}

// ==========================================
// POST - CRIAR ORDEM DE SERVIÇO
// ==========================================
// Endpoint: POST /api/ordensservico
// ==========================================

export async function criarOrdemServico(
  dados: CriarOrdemServico
): Promise<{
  mensagem: string;
  id: number;
  titulo: string;
  status: string;
}> {

  const headers = await obterHeaders();

  const resposta = await fetch(
    `${API_URL}/api/ordensservico`,
    {
      method: 'POST',

      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },

      body: JSON.stringify(dados),
    }
  );

  await verificarResposta(resposta);

  const resultado = await resposta
    .json()
    .catch(() => null);

  if (
    !resultado ||
    !Number.isInteger(resultado.id) ||
    resultado.id <= 0
  ) {
    throw new Error(
      'A API não retornou um identificador válido para a O.S.'
    );
  }

  return resultado;
}

// ==========================================
// IDENTIFICAR EXTENSÃO DA FOTOGRAFIA
// ==========================================

function obterExtensaoFoto(
  tipoConteudo: string
): string {

  switch (tipoConteudo.toLowerCase()) {

    case 'image/png':
      return 'png';

    case 'image/webp':
      return 'webp';

    case 'image/heic':
      return 'heic';

    case 'image/heif':
      return 'heif';

    case 'image/gif':
      return 'gif';

    case 'image/bmp':
      return 'bmp';

    default:
      return 'jpg';
  }
}

// ==========================================
// IDENTIFICAR TIPO DA FOTOGRAFIA
// ==========================================

function obterTipoFoto(
  foto: ImagePickerAsset
): string {

  if (foto.mimeType) {
    return foto.mimeType;
  }

  const caminho = (
    foto.fileName || foto.uri
  ).split('?')[0].toLowerCase();

  if (caminho.endsWith('.png')) {
    return 'image/png';
  }

  if (caminho.endsWith('.webp')) {
    return 'image/webp';
  }

  if (caminho.endsWith('.heic')) {
    return 'image/heic';
  }

  if (caminho.endsWith('.heif')) {
    return 'image/heif';
  }

  if (caminho.endsWith('.gif')) {
    return 'image/gif';
  }

  if (caminho.endsWith('.bmp')) {
    return 'image/bmp';
  }

  return 'image/jpeg';
}

// ==========================================
// POST - ENVIAR FOTOGRAFIA DA O.S.
// ==========================================
// O envio é centralizado em services/fotos.ts
// Compatível com Android, iOS e Expo Web.
// ==========================================

export async function enviarFotoOrdem(
  ordemId: number,
  foto: ImagePickerAsset
): Promise<void> {

  validarId(ordemId);

  if (!foto || !foto.uri) {
    throw new Error(
      'Nenhuma fotografia válida foi selecionada.'
    );
  }

  const tipo = obterTipoFoto(foto);

  const extensao = obterExtensaoFoto(tipo);

  const nome =
    foto.fileName?.trim() ||
    `foto-${Date.now()}.${extensao}`;

  // Utiliza o serviço centralizado de fotografias.
  // O FormData é criado dentro do arquivo fotos.ts.

  await enviarFoto(
    ordemId,
    foto.uri,
    nome,
    tipo
  );
}
