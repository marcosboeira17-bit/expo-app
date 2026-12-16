import { AppState, Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useSyncExternalStore } from 'react';
import type { ImagePickerAsset } from 'expo-image-picker';

import { obterToken } from './auth';
import { criarOrdemServico, FalhaConexaoError, type CriarOrdemServico } from './ordensServico';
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
        if (erro instanceof FalhaConexaoError) break;
      }
    }
    if (enviadas.length) ouvintesEnviadas.forEach(f => f(enviadas));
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
  const esperando = (fila ?? []).some(o => o.situacao === 'aguardando');
  if (!esperando) return;
  temporizador = setTimeout(() => { void enviarFila(); }, 30000);
}

let iniciado = false;

export function iniciarEnvioAutomatico(): void {
  if (iniciado || Platform.OS === 'web') return;
  iniciado = true;
  void carregar().then(() => enviarFila());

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
