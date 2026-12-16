import type { OrdemServico } from './ordensServico';

// ==========================================
// PRAZO DE ENTREGA DA O.S.
// ==========================================
// Destaca as O.S. em aberto que vencem amanhã, hoje ou já passaram do prazo,
// para o técnico lembrar delas toda vez que abre o app.

export type SituacaoPrazo = 'amanha' | 'hoje' | 'atrasada';

// Concluída e arquivada já foram feitas: não precisam de lembrete.
const STATUS_EM_ABERTO = ['Nova', 'EmAndamento', 'Pendente'];

// A data de entrega vem do SQL Server sem fuso ("2026-12-17T00:00:00"):
// vale só o dia, comparado com o dia do celular.
function diaDaEntrega(data: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function diaDeHoje(agora = new Date()): number {
  return Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate());
}

const UM_DIA = 24 * 60 * 60 * 1000;

export function situacaoPrazo(ordem: Pick<OrdemServico, 'status' | 'dataEntrega' | 'excluida'>, agora = new Date()): SituacaoPrazo | null {
  if (!ordem.dataEntrega || ordem.excluida) return null;
  if (!STATUS_EM_ABERTO.includes(ordem.status)) return null;
  const entrega = diaDaEntrega(ordem.dataEntrega);
  if (entrega === null) return null;

  const dias = Math.round((entrega - diaDeHoje(agora)) / UM_DIA);
  if (dias < 0) return 'atrasada';
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanha';
  return null;
}

// "17/12" e o turno, quando tem: "17/12 (Manhã)".
export function textoDataEntrega(ordem: Pick<OrdemServico, 'dataEntrega' | 'turnoEntrega'>): string {
  const m = ordem.dataEntrega ? /^(\d{4})-(\d{2})-(\d{2})/.exec(ordem.dataEntrega) : null;
  if (!m) return '';
  const turno = ordem.turnoEntrega === 'Manha' ? 'Manhã' : ordem.turnoEntrega === 'Tarde' ? 'Tarde' : null;
  return `${m[3]}/${m[2]}${turno ? ` (${turno})` : ''}`;
}

export const SELO_PRAZO: Record<SituacaoPrazo, { texto: string; cor: string; fundo: string; borda: string }> = {
  // Âmbar: lembrete. Vermelho só para o que já passou do prazo.
  amanha: { texto: 'Vence amanhã', cor: '#92400e', fundo: '#fef3c7', borda: '#f59e0b' },
  hoje: { texto: 'Vence hoje', cor: '#92400e', fundo: '#fde68a', borda: '#d97706' },
  atrasada: { texto: 'Atrasada', cor: '#991b1b', fundo: '#fee2e2', borda: '#dc2626' },
};

// Ordem do aviso: atrasadas primeiro, depois hoje, depois amanhã.
const PESO: Record<SituacaoPrazo, number> = { atrasada: 0, hoje: 1, amanha: 2 };

export function ordensPertoDoPrazo(ordens: OrdemServico[], agora = new Date()) {
  return ordens
    .map((ordem) => ({ ordem, situacao: situacaoPrazo(ordem, agora) }))
    .filter((x): x is { ordem: OrdemServico; situacao: SituacaoPrazo } => x.situacao !== null)
    .sort((a, b) => PESO[a.situacao] - PESO[b.situacao] || (a.ordem.dataEntrega ?? '').localeCompare(b.ordem.dataEntrega ?? ''));
}
