import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

// ==========================================
// DADOS GUARDADOS NO CELULAR (SEM INTERNET)
// ==========================================
// Cada consulta que deu certo (lista de O.S., detalhes, resumo, técnicos,
// redes e caixas) é guardada num arquivo no celular. Sem internet, o app
// mostra a última cópia e avisa na faixa amarela "Sem internet".

type Salvo<T> = { salvoEm: string; dados: T };

function pasta(): Directory {
  const dir = new Directory(Paths.document, 'offline');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function nomeArquivo(nome: string): string {
  return nome.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json';
}

export async function gravarDados<T>(nome: string, dados: T): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const f = new File(pasta(), nomeArquivo(nome));
    f.create({ overwrite: true, intermediates: true });
    const salvo: Salvo<T> = { salvoEm: new Date().toISOString(), dados };
    await f.write(JSON.stringify(salvo));
  } catch {
    // Sem espaço ou erro no arquivo: segue sem a cópia.
  }
}

export async function lerDados<T>(nome: string): Promise<Salvo<T> | null> {
  if (Platform.OS === 'web') return null;
  try {
    const f = new File(pasta(), nomeArquivo(nome));
    if (!f.exists) return null;
    const salvo = JSON.parse(await f.text()) as Salvo<T>;
    return salvo && typeof salvo.salvoEm === 'string' ? salvo : null;
  } catch {
    return null;
  }
}

// Erros que NÃO devem usar a cópia: o servidor respondeu e disse "não".
function erroDoServidor(erro: unknown): boolean {
  const msg = erro instanceof Error ? erro.message : '';
  return /sess[aã]o|permiss|n[aã]o encontrad|inv[aá]lid|login/i.test(msg);
}

// Busca no servidor; se falhar a conexão, devolve a última cópia salva.
export async function comCopiaLocal<T>(nome: string, buscar: () => Promise<T>): Promise<T> {
  try {
    const dados = await buscar();
    marcarOnline();
    void gravarDados(nome, dados);
    return dados;
  } catch (erro) {
    if (erroDoServidor(erro)) throw erro;
    const salvo = await lerDados<T>(nome);
    if (!salvo) throw erro;
    marcarOffline(salvo.salvoEm);
    return salvo.dados;
  }
}

// ==========================================
// ESTADO "SEM INTERNET" PARA A FAIXA AMARELA
// ==========================================

export type EstadoConexao = {
  // true quando a última consulta usou a cópia do celular.
  offline: boolean;
  // Data da cópia mais antiga mostrada (para "dados de 16/12 às 14:30").
  dadosDe: string | null;
};

let estado: EstadoConexao = { offline: false, dadosDe: null };
const ouvintes = new Set<() => void>();

function avisar() {
  ouvintes.forEach(f => f());
}

export function marcarOnline() {
  if (!estado.offline) return;
  estado = { offline: false, dadosDe: null };
  avisar();
}

export function marcarOffline(dadosDe: string | null = null) {
  const maisAntiga = estado.dadosDe && dadosDe
    ? (estado.dadosDe < dadosDe ? estado.dadosDe : dadosDe)
    : (estado.dadosDe ?? dadosDe);
  if (estado.offline && maisAntiga === estado.dadosDe) return;
  estado = { offline: true, dadosDe: maisAntiga };
  avisar();
}

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => { ouvintes.delete(f); };
}

export function useEstadoConexao(): EstadoConexao {
  return useSyncExternalStore(assinar, () => estado, () => estado);
}

export function formatarDataHora(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} às ${hh}:${mi}`;
}
