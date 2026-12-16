// Cabo óptico utilizado no serviço (obrigatório no fechamento da O.S.).
// Mesma lista do web: Si_asp.net_mvc/Services/CabosOpticos.cs.
export const NENHUM_CABO = 'Não foi usado cabo';

export const TIPOS_CABO: string[] = [
  'Drop flat (low friction)',
  'Drop figura 8',
  'Drop circular',
  'Autossustentado AS-80',
  'Autossustentado AS-120',
  'Autossustentado AS-200',
  'Autossustentado ASU (unitubo)',
  'Cabo espinado',
  'Subterrâneo em duto',
  'Diretamente enterrado (armado)',
  'Cabo interno (indoor)',
  'Cordão óptico / pigtail',
  'Outro',
  NENHUM_CABO,
];

export const FIBRAS_CABO: number[] = [1, 2, 4, 6, 12, 24, 36, 48, 72, 96, 144, 288];
