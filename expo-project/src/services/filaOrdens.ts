import { AppState, Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useSyncExternalStore } from 'react';
import type { ImagePickerAsset } from 'expo-image-picker';

import { obterToken } from './auth';
import {
  concluirOrdemServico, criarOrdemServico, enviarFotoOrdem, FalhaConexaoError, iniciarOrdemServico,
  type CriarOrdemServico, type DadosConclusao, type OrdemServico,
} from './ordensServico';
import { marcarOffline, marcarOnline } from './dadosOffline';

// ==========================================
// O.S. ABERTAS SEM INTERNET (FILA NO CELULAR)
// ==========================================
// Sem internet, a Nova O.S. fica guardada no celular com as fotos
// (copiadas para a pasta do app, não somem se a galeria apagar).
// Quando a conexão volta, o app envia sozinho, uma por vez.
// Cada O.S. tem uma chave única (chaveEnvio): se o envio cair no meio
// e o app mandar de novo, o servidor devolve a mesma O.S. e não duplica.

export type FotoGuardada = { uri: string; nome: string; tipo: string };

export type OrdemNaFila = {
  chaveEnvio: string;
  // Usuário que abriu (do login): só ele envia, para a O.S. não ir em nome de outro.
  usuarioId: number | null;
  criadaEm: string;
  dados: CriarOrdemServico;
  fotos: FotoGuardada[];
  // aguardando = esperando internet; erro = o servidor recusou (precisa corrigir).
  situacao: 'aguardando' | 'enviando' | 'erro';
  mensagem: string | null;
  tentativas: number;
  ultimaTentativa: string | null;
};

export type ResultadoEnvio = { chaveEnvio: string; id: number; titulo: string };

// Iniciar e concluir feitos sem internet numa O.S. que já existe.
export type FotoDaAcao = FotoGuardada & { chave: string; enviada: boolean };

export type AcaoNaFila = {
  chave: string;
  tipo: 'iniciar' | 'concluir';
  ordemId: number;
  ordemTitulo: string;
  usuarioId: number | null;
  criadaEm: string;
  servicoExecutado: string | null;
  // Cabo utilizado e reservas colocadas no fechamento.
  extras: DadosConclusao | null;
  fotos: FotoDaAcao[];
  situacao: 'aguardando' | 'enviando' | 'erro';
  mensagem: string | null;
  tentativas: number;
};

// Erro de conexão (sem internet, servidor fora do ar): tentar de novo depois.
export function ehFalhaConexao(erro: unknown): boolean {
  if (erro instanceof FalhaConexaoError || erro instanceof TypeError) return true;
  const msg = erro instanceof Error ? erro.message : '';
  return /network request failed|failed to fetch|fetch failed|network|internet|timeout|timed out|tempo esgotado|abort|unknownhost|unable to resolve|no address associated|java\.net|socket|connect|ssl|econn|enotfound|HTTP 5\d\d|HTTP 408|HTTP 429/i.test(msg);
}

// Texto para mostrar na tela: erro de conexão vira uma frase simples em português
// (nada de "fetch failed: java.net..."); os outros mantêm a mensagem do servidor.
export function mensagemErro(erro: unknown, padrao: string): string {
  if (ehFalhaConexao(erro)) return 'Sem internet no momento. Tente de novo quando a conexão voltar.';
  return erro instanceof Error && erro.message ? erro.message : padrao;
}

// ------------------------------------------
// ARQUIVOS
// ------------------------------------------

function pastaFila(): Directory {
  const dir = new Directory(Paths.document, 'fila-os');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function arquivoFila(): File {
  return new File(pastaFila(), 'fila.json');
}

let fila: OrdemNaFila[] | null = null;

async function carregar(): Promise<OrdemNaFila[]> {
  if (fila) return fila;
  if (Platform.OS === 'web') { fila = []; return fila; }
  try {
    const f = arquivoFila();
    const lida = f.exists ? JSON.parse(await f.text()) : [];
    fila = Array.isArray(lida) ? lida : [];
  } catch {
    fila = [];
  }
  // App fechado no meio de um envio: volta para "aguardando".
  fila = fila.map(o => (o.situacao === 'enviando' ? { ...o, situacao: 'aguardando' } : o));
  return fila;
}

async function salvarFila(nova: OrdemNaFila[]): Promise<void> {
  fila = nova;
  avisar();
  if (Platform.OS === 'web') return;
  const f = arquivoFila();
  f.create({ overwrite: true, intermediates: true });
  await f.write(JSON.stringify(nova));
}

let acoes: AcaoNaFila[] | null = null;

function arquivoAcoes(): File {
  return new File(pastaFila(), 'acoes.json');
}

async function carregarAcoes(): Promise<AcaoNaFila[]> {
  if (acoes) return acoes;
  if (Platform.OS === 'web') { acoes = []; return acoes; }
  try {
    const f = arquivoAcoes();
    const lida = f.exists ? JSON.parse(await f.text()) : [];
    acoes = Array.isArray(lida) ? lida : [];
  } catch {
    acoes = [];
  }
  acoes = acoes.map(a => (a.situacao === 'enviando' ? { ...a, situacao: 'aguardando' } : a));
  return acoes;
}

async function salvarAcoes(novas: AcaoNaFila[]): Promise<void> {
  acoes = novas;
  avisar();
  if (Platform.OS === 'web') return;
  const f = arquivoAcoes();
  f.create({ overwrite: true, intermediates: true });
  await f.write(JSON.stringify(novas));
}

async function atualizarAcao(chave: string, mudar: (a: AcaoNaFila) => AcaoNaFila): Promise<void> {
  const atual = await carregarAcoes();
  await salvarAcoes(atual.map(a => (a.chave === chave ? mudar(a) : a)));
}

async function atualizar(chave: string, mudar: (o: OrdemNaFila) => OrdemNaFila): Promise<void> {
  const atual = await carregar();
  await salvarFila(atual.map(o => (o.chaveEnvio === chave ? mudar(o) : o)));
}

export function novaChaveEnvio(): string {
  let s = '';
  for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
  return `${Date.now().toString(36)}-${s}`;
}

function extensao(tipo: string): string {
  if (tipo.includes('png')) return 'png';
  if (tipo.includes('webp')) return 'webp';
  return 'jpg';
}

// ------------------------------------------
// USUÁRIO DO LOGIN (lido do token, sem internet)
// ------------------------------------------

function decodificarBase64(texto: string): string {
  const b64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const completo = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  if (typeof globalThis.atob === 'function') return globalThis.atob(completo);
  return '';
}

export async function usuarioDoLogin(): Promise<number | null> {
  try {
    const token = await obterToken();
    const parte = token?.split('.')[1];
    if (!parte) return null;
    const dados = JSON.parse(decodificarBase64(parte));
    const id = Number(dados.sub ?? dados.nameid ??
      dados['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier']);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

// ------------------------------------------
// GUARDAR, LISTAR, EXCLUIR
// ------------------------------------------

// Guarda a O.S. com cópia das fotos na pasta do app.
export async function guardarOrdem(
  dados: CriarOrdemServico,
  fotos: ImagePickerAsset[],
  substituir?: string
): Promise<OrdemNaFila> {
  if (Platform.OS === 'web') throw new Error('Sem internet. No navegador a O.S. não fica guardada.');

  const chaveEnvio = substituir ?? novaChaveEnvio();
  const pasta = new Directory(pastaFila(), chaveEnvio);
  if (!pasta.exists) pasta.create({ intermediates: true, idempotent: true });

  const guardadas: FotoGuardada[] = [];
  for (let i = 0; i < fotos.length; i++) {
    const foto = fotos[i];
    const ext = extensao(foto.uri.toLowerCase());
    const tipo = foto.mimeType || (ext === 'jpg' ? 'image/jpeg' : `image/${ext}`);
    const nome = foto.fileName?.trim() || `foto-${i + 1}.${extensao(tipo)}`;
    // Foto que já está na pasta da fila (corrigindo a O.S.): mantém.
    if (foto.uri.startsWith(pasta.uri)) {
      guardadas.push({ uri: foto.uri, nome, tipo });
      continue;
    }
    const destino = new File(pasta, `${Date.now()}-${i + 1}.${extensao(tipo)}`);
    await new File(foto.uri).copy(destino);
    guardadas.push({ uri: destino.uri, nome, tipo });
  }

  const atual = await carregar();
  const anterior = atual.find(o => o.chaveEnvio === chaveEnvio);
  // Corrigindo: apaga as fotos que a pessoa tirou da O.S.
  anterior?.fotos.forEach(f => {
    if (!guardadas.some(g => g.uri === f.uri)) {
      try { new File(f.uri).delete(); } catch { /* já não existe */ }
    }
  });

  const ordem: OrdemNaFila = {
    chaveEnvio,
    usuarioId: anterior?.usuarioId ?? await usuarioDoLogin(),
    criadaEm: anterior?.criadaEm ?? new Date().toISOString(),
    dados,
    fotos: guardadas,
    situacao: 'aguardando',
    mensagem: null,
    tentativas: 0,
    ultimaTentativa: null,
  };
  await salvarFila(anterior
    ? atual.map(o => (o.chaveEnvio === chaveEnvio ? ordem : o))
    : [...atual, ordem]);
  agendar();
  return ordem;
}

export async function listarFila(): Promise<OrdemNaFila[]> {
  return [...await carregar()];
}

export async function buscarNaFila(chave: string): Promise<OrdemNaFila | null> {
  return (await carregar()).find(o => o.chaveEnvio === chave) ?? null;
}

export async function excluirDaFila(chave: string): Promise<void> {
  const ordem = (await carregar()).find(o => o.chaveEnvio === chave);
  if (ordem?.situacao === 'enviando') throw new Error('Esta O.S. está sendo enviada agora.');
  await removerDaFila(chave);
}

async function removerDaFila(chave: string): Promise<void> {
  const atual = await carregar();
  try {
    const pasta = new Directory(pastaFila(), chave);
    if (pasta.exists) pasta.delete();
  } catch { /* segue */ }
  await salvarFila(atual.filter(o => o.chaveEnvio !== chave));
}

// Fotos guardadas no formato que a tela e o envio usam.
export function fotosComoAssets(ordem: OrdemNaFila): ImagePickerAsset[] {
  return ordem.fotos.map(f => ({
    uri: f.uri,
    fileName: f.nome,
    mimeType: f.tipo,
    width: 0,
    height: 0,
    type: 'image',
  }) as ImagePickerAsset);
}

// Guarda "iniciar" ou "concluir" feito sem internet. As fotos do
// fechamento são copiadas para a pasta do app, cada uma com sua chave.
export async function guardarAcao(
  tipo: 'iniciar' | 'concluir',
  ordem: Pick<OrdemServico, 'id' | 'titulo'>,
  servicoExecutado: string | null = null,
  fotos: ImagePickerAsset[] = [],
  extras: DadosConclusao | null = null
): Promise<AcaoNaFila> {
  if (Platform.OS === 'web') throw new Error('Sem internet. No navegador não dá para guardar.');
  const atual = await carregarAcoes();
  if (atual.some(a => a.ordemId === ordem.id && a.tipo === tipo)) {
    throw new Error(tipo === 'iniciar' ? 'O início desta O.S. já está guardado.' : 'A conclusão desta O.S. já está guardada.');
  }
  const chave = novaChaveEnvio();
  const pasta = new Directory(pastaFila(), `acao-${chave}`);
  const guardadas: FotoDaAcao[] = [];
  for (let i = 0; i < fotos.length; i++) {
    if (!pasta.exists) pasta.create({ intermediates: true, idempotent: true });
    const foto = fotos[i];
    const ext = extensao((foto.mimeType || foto.uri).toLowerCase());
    const tipoFoto = foto.mimeType || (ext === 'jpg' ? 'image/jpeg' : `image/${ext}`);
    const destino = new File(pasta, `${i + 1}.${ext}`);
    await new File(foto.uri).copy(destino);
    guardadas.push({
      uri: destino.uri,
      nome: foto.fileName?.trim() || `foto-${i + 1}.${ext}`,
      tipo: tipoFoto,
      chave: `${chave}-f${i + 1}`,
      enviada: false,
    });
  }
  const acao: AcaoNaFila = {
    chave,
    tipo,
    ordemId: ordem.id,
    ordemTitulo: ordem.titulo,
    usuarioId: await usuarioDoLogin(),
    criadaEm: new Date().toISOString(),
    servicoExecutado,
    extras,
    fotos: guardadas,
    situacao: 'aguardando',
    mensagem: null,
    tentativas: 0,
  };
  await salvarAcoes([...atual, acao]);
  agendar();
  return acao;
}

async function removerAcao(chave: string): Promise<void> {
  const atual = await carregarAcoes();
  try {
    const pasta = new Directory(pastaFila(), `acao-${chave}`);
    if (pasta.exists) pasta.delete();
  } catch { /* segue */ }
  await salvarAcoes(atual.filter(a => a.chave !== chave));
}

// Descartar o que foi feito sem internet (ex.: o servidor recusou).
// Descartar o início também descarta a conclusão da mesma O.S.
export async function descartarAcao(chave: string): Promise<void> {
  const atual = await carregarAcoes();
  const acao = atual.find(a => a.chave === chave);
  if (!acao) return;
  if (acao.situacao === 'enviando') throw new Error('Está sendo enviado agora.');
  const juntas = acao.tipo === 'iniciar'
    ? atual.filter(a => a.ordemId === acao.ordemId)
    : [acao];
  for (const a of juntas) await removerAcao(a.chave);
}

// Envia uma ação. Lança o erro para quem chamou decidir (conexão x recusa).
async function enviarAcao(acao: AcaoNaFila): Promise<void> {
  if (acao.tipo === 'iniciar') {
    try {
      await iniciarOrdemServico(acao.ordemId);
    } catch (erro) {
      // Já tinha saído de "Nova" (ex.: o envio anterior chegou): segue.
      if (/somente ordens de servi[cç]o novas/i.test(erro instanceof Error ? erro.message : '')) return;
      throw erro;
    }
    return;
  }
  for (const foto of acao.fotos) {
    if (foto.enviada) continue;
    await enviarFotoOrdem(acao.ordemId, {
      uri: foto.uri, fileName: foto.nome, mimeType: foto.tipo, width: 0, height: 0, type: 'image',
    } as ImagePickerAsset, foto.chave);
    await atualizarAcao(acao.chave, a => ({
      ...a, fotos: a.fotos.map(f => (f.chave === foto.chave ? { ...f, enviada: true } : f)),
    }));
  }
  await concluirOrdemServico(
    acao.ordemId,
    acao.servicoExecutado ?? '',
    acao.extras ?? { caboTipo: '', caboFibras: null, reservasCabo: [] },
    acao.criadaEm
  );
}

export function useAcoesFila(): AcaoNaFila[] {
  useEffect(() => {
    if (!acoes) void carregarAcoes().then(avisar);
  }, []);
  return useSyncExternalStore(assinar, () => acoes ?? VAZIA_ACOES, () => VAZIA_ACOES);
}

const VAZIA_ACOES: AcaoNaFila[] = [];

// ------------------------------------------
// ENVIO AUTOMÁTICO
// ------------------------------------------

let enviando: Promise<ResultadoEnvio[]> | null = null;
const ouvintesEnviadas = new Set<(r: ResultadoEnvio[]) => void>();

export function aoEnviarOrdens(f: (r: ResultadoEnvio[]) => void): () => void {
  ouvintesEnviadas.add(f);
  return () => { ouvintesEnviadas.delete(f); };
}

// Envia as O.S. guardadas (as que esperam internet). Uma por vez.
// forcar = true também tenta as que o servidor recusou (botão "Enviar agora").
export function enviarFila(forcar = false): Promise<ResultadoEnvio[]> {
  if (enviando) return enviando;
  enviando = (async () => {
    const enviadas: ResultadoEnvio[] = [];
    let semConexaoOs = false;
    const usuario = await usuarioDoLogin();
    if (!usuario) return enviadas;

    for (const ordem of await listarFila()) {
      if (ordem.usuarioId && ordem.usuarioId !== usuario) continue;
      if (ordem.situacao === 'erro' && !forcar) continue;

      await atualizar(ordem.chaveEnvio, o => ({ ...o, situacao: 'enviando' }));
      try {
        const dados: CriarOrdemServico = {
          ...ordem.dados,
          chaveEnvio: ordem.chaveEnvio,
          dataCriacaoAparelho: ordem.criadaEm,
        };
        const r = await criarOrdemServico(dados, fotosComoAssets(ordem));
        marcarOnline();
        enviadas.push({ chaveEnvio: ordem.chaveEnvio, id: r.id, titulo: r.titulo ?? ordem.dados.titulo });
        await removerDaFila(ordem.chaveEnvio);
      } catch (erro) {
        const msg = erro instanceof Error ? erro.message : 'Não foi possível enviar.';
        // Sem internet, servidor fora do ar ou login vencido: tenta de novo depois.
        const temporario = erro instanceof FalhaConexaoError || /sess[aã]o|login/i.test(msg);
        if (erro instanceof FalhaConexaoError) marcarOffline();
        await atualizar(ordem.chaveEnvio, o => ({
          ...o,
          situacao: temporario ? 'aguardando' : 'erro',
          mensagem: temporario && erro instanceof FalhaConexaoError ? null : msg,
          tentativas: o.tentativas + 1,
          ultimaTentativa: new Date().toISOString(),
        }));
        // Sem conexão: não adianta tentar as outras agora.
        if (erro instanceof FalhaConexaoError) { semConexaoOs = true; break; }
      }
    }
    // Depois das O.S. novas: iniciar/concluir, na ordem em que foram feitos.
    let semConexao = semConexaoOs;
    const bloqueadas = new Set<number>();
    let acoesEnviadas = 0;
    for (const acao of await carregarAcoes().then(a => [...a])) {
      if (semConexao) break;
      if (acao.usuarioId && acao.usuarioId !== usuario) continue;
      if (bloqueadas.has(acao.ordemId)) continue;
      if (acao.situacao === 'erro' && !forcar) { bloqueadas.add(acao.ordemId); continue; }

      await atualizarAcao(acao.chave, a => ({ ...a, situacao: 'enviando' }));
      try {
        const atualizada = (await carregarAcoes()).find(a => a.chave === acao.chave) ?? acao;
        await enviarAcao(atualizada);
        marcarOnline();
        acoesEnviadas++;
        await removerAcao(acao.chave);
      } catch (erro) {
        const msg = erro instanceof Error ? erro.message : 'Não foi possível enviar.';
        const conexao = ehFalhaConexao(erro);
        const temporario = conexao || /sess[aã]o|login/i.test(msg);
        if (conexao) { marcarOffline(); semConexao = true; }
        bloqueadas.add(acao.ordemId);
        await atualizarAcao(acao.chave, a => ({
          ...a,
          situacao: temporario ? 'aguardando' : 'erro',
          mensagem: conexao ? null : msg,
          tentativas: a.tentativas + 1,
        }));
      }
    }

    if (enviadas.length || acoesEnviadas) ouvintesEnviadas.forEach(f => f(enviadas));
    return enviadas;
  })().finally(() => {
    enviando = null;
    agendar();
  });
  return enviando;
}

// Tenta a cada 30 s enquanto houver O.S. esperando internet,
// e na hora em que a internet volta ou o app volta para a tela.
let temporizador: ReturnType<typeof setTimeout> | null = null;

function agendar() {
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  const esperando = (fila ?? []).some(o => o.situacao === 'aguardando') ||
    (acoes ?? []).some(a => a.situacao === 'aguardando');
  if (!esperando) return;
  temporizador = setTimeout(() => { void enviarFila(); }, 30000);
}

let iniciado = false;

export function iniciarEnvioAutomatico(): void {
  if (iniciado || Platform.OS === 'web') return;
  iniciado = true;
  void Promise.all([carregar(), carregarAcoes()]).then(() => enviarFila());

  AppState.addEventListener('change', estadoApp => {
    if (estadoApp === 'active') void enviarFila();
  });

  void import('expo-network').then(Network => {
    Network.addNetworkStateListener(rede => {
      if (rede.isConnected && rede.isInternetReachable !== false) {
        void enviarFila();
      }
    });
  }).catch(() => undefined);
}

// ------------------------------------------
// HOOK PARA AS TELAS
// ------------------------------------------

const ouvintes = new Set<() => void>();
const VAZIA: OrdemNaFila[] = [];

// A fila é trocada por uma lista nova a cada mudança (salvarFila),
// então a referência serve para o React saber que mudou.
function avisar() {
  ouvintes.forEach(f => f());
}

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => { ouvintes.delete(f); };
}

export function useFilaOrdens(): OrdemNaFila[] {
  useEffect(() => {
    if (!fila) void carregar().then(avisar);
  }, []);
  return useSyncExternalStore(assinar, () => fila ?? VAZIA, () => VAZIA);
}
