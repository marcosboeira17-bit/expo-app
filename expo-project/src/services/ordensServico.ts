import { obterToken } from './auth';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';
import { fetch as expoFetch } from 'expo/fetch';
import { anexarFotoFormulario, enviarFoto } from './fotos';
import { comCopiaLocal, gravarDados, lerDados } from './dadosOffline';

// Sem internet ou servidor fora do ar (o pedido nem chegou a ter resposta).
// A Nova O.S. usa isso para guardar a O.S. no celular e enviar depois.
export class FalhaConexaoError extends Error {
  constructor(mensagem = 'Sem conexão com o servidor.') {
    super(mensagem);
    this.name = 'FalhaConexaoError';
  }
}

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
  // Cabo que o operador pediu para o técnico usar
  caboSolicitado?: string | null;
  // Prazo de entrega ("2026-12-17T00:00:00") e turno ("Manha" ou "Tarde")
  dataEntrega?: string | null;
  turnoEntrega?: string | null;
  // Localização (GPS) salva na O.S. - todos veem
  latitude?: number | null;
  longitude?: number | null;
  precisaoLocalizacao?: number | null;
  dataLocalizacao?: string | null;
  podeAlterarLocalizacao?: boolean;
  // Pendência marcada pelo projetista (status 'Pendente')
  observacaoPendencia?: string | null;
  dataPendencia?: string | null;
  // Fotos do serviço já enviadas por técnicos e o mínimo para concluir (2)
  fotosServico?: number;
  minimoFotosConclusao?: number;
  // Técnico que concluiu pode editar até prazoEdicao (24h após concluir)
  podeEditar?: boolean;
  prazoEdicao?: string | null;
  servicoExecutado?: string | null;
  // Cabo óptico usado no serviço (escolhido no fechamento)
  caboUtilizado?: string | null;
  // Reservas de cabo do mapinha: solicitadas (abertura) e colocadas (técnico)
  reservasCabo?: {
    id: number; tipo: 'solicitada' | 'colocada'; latitude: number; longitude: number;
    anotacao?: string | null; usuarioNome?: string | null;
  }[];
  tecnicoExecutorId?: number | null;
  tecnicoExecutorNome?: string | null;
  podeConcluir?: boolean;
  // Revisão do projetista na O.S. concluída (arquivar ou devolver como pendente)
  podeArquivar?: boolean;
  podeMarcarPendencia?: boolean;
  dataArquivamento?: string | null;
  // Feedback (nota de 1 a 5): qualquer usuário avalia depois que a O.S. é arquivada
  podeAvaliar?: boolean;
  mediaFeedback?: number | null;
  totalFeedbacks?: number;
  // Excluída por quem criou (criada errada): fica nas arquivadas com o motivo
  excluida?: boolean;
  dataExclusao?: string | null;
  motivoExclusao?: string | null;
  usuarioExclusaoNome?: string | null;
  // Só quem criou, enquanto a O.S. está Nova
  podeExcluir?: boolean;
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
  // Cabo que o técnico deve usar (obrigatório)
  caboSolicitadoTipo: string;
  caboSolicitadoFibras: number | null;
  dataEntrega: string | null;
  turnoEntrega: number | null;
  tecnicoResponsavelId: number | null;
  // Localização opcional (GPS do celular)
  latitude?: number | null;
  longitude?: number | null;
  precisaoLocalizacao?: number | null;
  // Reservas de cabo pedidas no mapinha (opcional)
  reservasCabo?: { latitude: number; longitude: number; anotacao: string | null }[];
  // O.S. aberta sem internet: chave única (não duplica no reenvio)
  // e hora em que foi preenchida no celular.
  chaveEnvio?: string | null;
  dataCriacaoAparelho?: string | null;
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

// Sem internet: devolve a última lista guardada no celular.
export async function buscarOrdensServico(
  arquivadas = false
): Promise<OrdemServico[]> {
  const ordens = await comCopiaLocal(
    arquivadas ? 'ordens-arquivadas' : 'ordens',
    () => buscarOrdensServicoServidor(arquivadas)
  );
  if (!arquivadas) void guardarDetalhesAbertas(ordens);
  return ordens;
}

async function buscarOrdensServicoServidor(
  arquivadas: boolean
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

// Sem internet: devolve os detalhes guardados; se a O.S. nunca foi
// aberta neste celular, usa o que veio na lista.
export async function buscarOrdemPorId(
  id: number
): Promise<OrdemServico> {
  validarId(id);
  try {
    return await comCopiaLocal(`ordem-${id}`, () => buscarOrdemPorIdServidor(id));
  } catch (erro) {
    const lista = await lerDados<OrdemServico[]>('ordens');
    const daLista = lista?.dados.find(o => o.id === id);
    if (!daLista || /sess[aã]o|permiss|n[aã]o encontrad/i.test(erro instanceof Error ? erro.message : '')) throw erro;
    return daLista;
  }
}

// Depois de carregar a lista com internet, guarda os detalhes das O.S.
// em aberto (até 40), para abrir cada uma mesmo sem internet.
// No máximo uma vez a cada 15 minutos.
let ultimaGuardaDetalhes = 0;
async function guardarDetalhesAbertas(ordens: OrdemServico[]): Promise<void> {
  if (Platform.OS === 'web' || Date.now() - ultimaGuardaDetalhes < 15 * 60 * 1000) return;
  ultimaGuardaDetalhes = Date.now();
  const abertas = ordens.filter(o => o.status !== 'Arquivada' && o.status !== 'Concluida').slice(0, 40);
  for (const o of abertas) {
    try {
      await gravarDados(`ordem-${o.id}`, await buscarOrdemPorIdServidor(o.id));
    } catch {
      return; // caiu a internet: tenta na próxima vez
    }
  }
}

async function buscarOrdemPorIdServidor(
  id: number
): Promise<OrdemServico> {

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
  caboUtilizado?: string | null;
  tecnicoExecutorId: number;
  tecnicoExecutorNome: string;
  dataConclusao: string;
  podeConcluir: false;
};

// Cabo utilizado (obrigatório) e reservas que o técnico deixou (opcional).
export type DadosConclusao = {
  caboTipo: string;
  caboFibras: number | null;
  reservasCabo: { latitude: number; longitude: number; anotacao: string | null }[];
};

export async function concluirOrdemServico(
  id: number,
  servicoExecutado: string,
  extras: DadosConclusao,
  // Concluída sem internet: hora em que foi concluída no celular.
  dataConclusaoAparelho?: string
): Promise<ResultadoConclusao> {
  validarId(id);
  const servico = servicoExecutado.trim();
  if (!servico) throw new Error('Informe o serviço executado.');

  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/concluir`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ servicoExecutado: servico, ...extras, dataConclusaoAparelho: dataConclusaoAparelho ?? null }),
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

export async function buscarTecnicos(): Promise<Tecnico[]> {
  return comCopiaLocal('tecnicos', buscarTecnicosServidor);
}

async function buscarTecnicosServidor():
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

// Abertura da O.S.: até 8 fotos (Marcos, 16/12). Igual ao servidor.
export const MAXIMO_FOTOS_ABERTURA = 8;

// ==========================================
// POST - CRIAR ORDEM DE SERVIÇO
// ==========================================
// Endpoint: POST /api/ordensservico
// multipart/form-data: "dados" (JSON da O.S.) + "fotos" (1 a 8 arquivos).
// A O.S. só é criada com pelo menos 1 foto, tudo numa só chamada.
// ==========================================

export async function criarOrdemServico(
  dados: CriarOrdemServico,
  fotos: ImagePickerAsset[]
): Promise<{
  mensagem: string;
  id: number;
  titulo: string;
  status: string;
  // true quando o servidor já tinha recebido esta O.S. (mesma chaveEnvio)
  repetida?: boolean;
}> {

  if (fotos.length < 1) {
    throw new Error('Anexe pelo menos 1 foto para abrir a O.S.');
  }
  if (fotos.length > MAXIMO_FOTOS_ABERTURA) {
    throw new Error(`Envie no máximo ${MAXIMO_FOTOS_ABERTURA} fotos.`);
  }

  const headers = await obterHeaders();

  const formulario = new FormData();
  formulario.append('dados', JSON.stringify(dados));

  for (let i = 0; i < fotos.length; i++) {
    const foto = fotos[i];
    const tipo = obterTipoFoto(foto);
    const nome =
      foto.fileName?.trim() ||
      `foto-${Date.now()}-${i + 1}.${obterExtensaoFoto(tipo)}`;
    await anexarFotoFormulario(formulario, 'fotos', foto.uri, nome, tipo);
  }

  // Sem Content-Type: o fetch monta o multipart com o boundary.
  const requisicao = Platform.OS === 'web' ? fetch : expoFetch;
  // Sinal fraco pode deixar o envio parado: depois de 2 minutos desiste
  // e a O.S. fica guardada no celular (a chaveEnvio evita duplicar).
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), 120000);
  let resposta: Response;
  try {
    resposta = (await requisicao(
      `${API_URL}/api/ordensservico`,
      {
        method: 'POST',
        headers: {
          ...headers,
          Accept: 'application/json',
        },
        body: formulario,
        signal: controle.signal,
      }
    )) as unknown as Response;
  } catch {
    throw new FalhaConexaoError('Sem internet no momento.');
  } finally {
    clearTimeout(limite);
  }

  // Servidor fora do ar ou reiniciando: dá para tentar de novo depois.
  if (resposta.status >= 500 || resposta.status === 408 || resposta.status === 429) {
    throw new FalhaConexaoError(`O servidor não respondeu (HTTP ${resposta.status}).`);
  }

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
  foto: ImagePickerAsset,
  chaveEnvio?: string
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
    tipo,
    undefined,
    chaveEnvio
  );
}

// ==========================================
// PATCH - ARQUIVAR O.S. (projetista)
// ==========================================
// Endpoint: PATCH /api/ordensservico/{id}/arquivar
// Só o projetista, e só O.S. concluída.
// ==========================================
export type ResultadoArquivamento = {
  mensagem: string;
  id: number;
  status: 'Arquivada';
  dataArquivamento: string;
};

export async function arquivarOrdemServico(id: number): Promise<ResultadoArquivamento> {
  validarId(id);
  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/arquivar`, {
    method: 'PATCH',
    headers,
  });
  if (resposta.status === 404 || resposta.status === 405) {
    const dados = await resposta.clone().json().catch(() => null);
    if (!dados?.mensagem) {
      throw new Error('O servidor ainda não permite arquivar pelo app. Publique a versão nova do site.');
    }
  }
  await verificarResposta(resposta);
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || resultado.id !== id || resultado.status !== 'Arquivada' ||
      typeof resultado.mensagem !== 'string') {
    throw new Error('A API não confirmou o arquivamento. Atualize a ordem.');
  }
  return resultado;
}

// ==========================================
// PATCH - EXCLUIR O.S. CRIADA ERRADA (quem criou)
// ==========================================
// Endpoint: PATCH /api/ordensservico/{id}/excluir
// Body: { motivo } - obrigatório.
// Só quem criou, enquanto a O.S. está Nova. Não apaga:
// a O.S. vai para as arquivadas com o selo "Excluída" e o motivo.
// ==========================================
export const TAMANHO_MAXIMO_MOTIVO_EXCLUSAO = 500;

export type ResultadoExclusao = {
  mensagem: string;
  id: number;
  status: 'Arquivada';
  excluida: true;
  dataExclusao: string;
  motivoExclusao: string;
};

export async function excluirOrdemServico(id: number, motivo: string): Promise<ResultadoExclusao> {
  validarId(id);
  const texto = motivo.trim();
  if (!texto) throw new Error('Informe o motivo da exclusão.');
  if (texto.length > TAMANHO_MAXIMO_MOTIVO_EXCLUSAO) {
    throw new Error(`O motivo deve ter até ${TAMANHO_MAXIMO_MOTIVO_EXCLUSAO} caracteres.`);
  }

  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/excluir`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo: texto }),
  });
  if (resposta.status === 404 || resposta.status === 405) {
    const dados = await resposta.clone().json().catch(() => null);
    if (!dados?.mensagem) {
      throw new Error('O servidor ainda não permite excluir pelo app. Publique a versão nova do site.');
    }
  }
  await verificarResposta(resposta);
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || resultado.id !== id || resultado.excluida !== true ||
      typeof resultado.mensagem !== 'string') {
    throw new Error('A API não confirmou a exclusão. Atualize a ordem.');
  }
  return resultado;
}

// ==========================================
// PATCH - MARCAR PENDÊNCIA (projetista)
// ==========================================
// Endpoint: PATCH /api/ordensservico/{id}/pendencia
// Body: { observacao } - o que faltou ou foi mal executado.
// A O.S. volta para o técnico com status Pendente.
// ==========================================
export type ResultadoPendencia = {
  mensagem: string;
  id: number;
  status: 'Pendente';
  observacaoPendencia: string;
  dataPendencia: string;
};

export async function marcarPendenciaOrdem(id: number, observacao: string): Promise<ResultadoPendencia> {
  validarId(id);
  const texto = observacao.trim();
  if (!texto) throw new Error('Descreva o que faltou ou foi mal executado.');
  if (texto.length > 1000) throw new Error('A pendência deve ter até 1000 caracteres.');

  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/pendencia`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ observacao: texto }),
  });
  if (resposta.status === 404 || resposta.status === 405) {
    const dados = await resposta.clone().json().catch(() => null);
    if (!dados?.mensagem) {
      throw new Error('O servidor ainda não permite marcar pendência pelo app. Publique a versão nova do site.');
    }
  }
  await verificarResposta(resposta);
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || resultado.id !== id || resultado.status !== 'Pendente' ||
      typeof resultado.mensagem !== 'string') {
    throw new Error('A API não confirmou a pendência. Atualize a ordem.');
  }
  return resultado;
}

// ==========================================
// FEEDBACK DO SERVIÇO (nota de 1 a 5 + comentário)
// ==========================================
// GET  /api/ordensservico/{id}/feedbacks
// POST /api/ordensservico/{id}/feedbacks  { nota, comentario }
// Um feedback por usuário: enviar de novo atualiza o anterior.
// ==========================================
export type FeedbackOrdem = {
  id: number;
  usuarioId: number;
  usuarioNome: string;
  nota: number;
  comentario: string;
  dataCriacaoUtc: string;
  dataAtualizacaoUtc: string | null;
  meu: boolean;
};

export type ListaFeedbacks = {
  ordemServicoId: number;
  podeAvaliar: boolean;
  media: number | null;
  total: number;
  feedbacks: FeedbackOrdem[];
};

export async function buscarFeedbacks(id: number): Promise<ListaFeedbacks> {
  validarId(id);
  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/feedbacks`, { headers });
  await verificarResposta(resposta);
  const dados = await resposta.json().catch(() => null);
  return {
    ordemServicoId: id,
    podeAvaliar: dados?.podeAvaliar === true,
    media: typeof dados?.media === 'number' ? dados.media : null,
    total: Number(dados?.total) || 0,
    feedbacks: Array.isArray(dados?.feedbacks) ? dados.feedbacks : [],
  };
}

export async function enviarFeedback(
  id: number,
  nota: number,
  comentario: string
): Promise<{ mensagem: string }> {
  validarId(id);
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) throw new Error('Escolha uma nota de 1 a 5 estrelas.');
  const texto = comentario.trim();
  if (!texto) throw new Error('Escreva um comentário sobre o serviço.');
  if (texto.length > 1000) throw new Error('O comentário deve ter até 1000 caracteres.');

  const headers = await obterHeaders();
  const resposta = await fetch(`${API_URL}/api/ordensservico/${id}/feedbacks`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nota, comentario: texto }),
  });
  await verificarResposta(resposta);
  const resultado = await resposta.json().catch(() => null);
  if (!resultado || typeof resultado.mensagem !== 'string') {
    throw new Error('A API não confirmou o feedback. Tente novamente.');
  }
  return resultado;
}
