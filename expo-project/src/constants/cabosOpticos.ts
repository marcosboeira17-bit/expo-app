// Cabo óptico: solicitado na abertura e utilizado no fechamento (os dois obrigatórios).
// Mesma lista do web: Si_asp.net_mvc/Services/CabosOpticos.cs.
export const NENHUM_CABO = 'Sem cabo (não usa cabo)';

export const TIPOS_CABO: string[] = [
  // Só os cabos que a empresa usa (Marcos, 16/12).
  'Drop flat (low friction)',
  'Drop figura 8',
  'Autossustentado AS-80',
  'Autossustentado AS-120',
  NENHUM_CABO,
];

export const FIBRAS_CABO: number[] = [1, 2, 4, 6, 12, 24, 36, 48, 72, 96, 144, 288];

// Separa o texto gravado ("Drop figura 8 · 1 F.O") em tipo + fibras para preencher o campo.
export function separarCabo(cabo?: string | null): { tipo: string; fibras: number | null } {
  if (!cabo) return { tipo: '', fibras: null };
  const [tipo, resto] = cabo.split(' · ');
  if (!TIPOS_CABO.includes(tipo)) return { tipo: '', fibras: null };
  const n = resto ? parseInt(resto, 10) : NaN;
  return { tipo, fibras: FIBRAS_CABO.includes(n) ? n : null };
}
