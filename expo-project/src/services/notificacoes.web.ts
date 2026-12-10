// Implementação exclusiva do navegador.
// O Metro seleciona este arquivo no Expo Web e mantém notificacoes.ts no Android.
// Nenhuma dependência nativa de notificações é carregada aqui.
export const CANAL_NOTIFICACOES = 'ordens-servico';
export type ResultadoNotificacoes = 'registrado' | 'sem-permissao' | 'indisponivel';

export async function configurarNotificacoes(): Promise<boolean> {
  return false;
}

export async function solicitarPermissaoNotificacoes(): Promise<boolean> {
  return false;
}

export async function registrarNotificacoes(): Promise<string | null> {
  return null;
}

export async function vincularDispositivo(_jwt: string): Promise<ResultadoNotificacoes> {
  return 'indisponivel';
}

export async function desvincularDispositivo(_jwt: string): Promise<void> {}

export async function limparNotificacoesLocais(): Promise<void> {}

export async function testarNotificacao(): Promise<boolean> {
  return false;
}
