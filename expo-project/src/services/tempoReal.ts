import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  HttpTransportType,
  LogLevel,
} from '@microsoft/signalr';

import { obterToken } from './auth';

// Atualização em tempo real: o servidor manda "OSAlterada" para todos
// quando alguém altera uma O.S. (web ou app). As telas abertas recarregam
// os dados sozinhas e um aviso discreto mostra quem alterou.
//
// A conexão fica aberta só com o app em primeiro plano. Ao voltar para o
// app (ou se a conexão cair e voltar), as telas recarregam, porque podem ter
// perdido avisos nesse meio tempo. Com o app fechado continua valendo o push.

const API_URL = 'https://marcosboeira-001-site1.ltempurl.com';

export type TipoAlteracao =
  | 'criada' | 'editada' | 'iniciada' | 'concluida' | 'arquivada' | 'excluida'
  | 'pendente' | 'foto' | 'feedback' | 'localizacao' | 'alterada';

export type AlteracaoOrdem = {
  ordemServicoId: number;
  tipo: TipoAlteracao;
  usuarioId: number;
  nomeUsuario: string;
  // true quando fui eu (neste ou em outro aparelho).
  minha: boolean;
};

// null = a conexão voltou e pode ter perdido avisos: recarregue tudo.
type Ouvinte = (alteracao: AlteracaoOrdem | null) => void;

// Telas abertas: enquanto houver alguma, a conexão fica ligada.
const ouvintes = new Set<Ouvinte>();
// Só escutam (o aviso no topo do app): não mantêm a conexão ligada,
// assim ela fecha quando a pessoa sai da conta e volta à tela de login.
const ouvintesPassivos = new Set<Ouvinte>();
let conexao: HubConnection | null = null;
let iniciando: Promise<void> | null = null;
let estadoApp: AppStateStatus = AppState.currentState;
let jaConectou = false;
let tentativaAgendada: ReturnType<typeof setTimeout> | null = null;
let meuUsuarioId = 0;

const TEXTO_ACAO: Record<string, string> = {
  criada: 'criou a', editada: 'editou a', iniciada: 'iniciou a', concluida: 'concluiu a',
  arquivada: 'arquivou a', excluida: 'excluiu a', pendente: 'marcou pendência na', foto: 'adicionou foto na',
  feedback: 'deu feedback na', localizacao: 'alterou a localização da',
};

export function descreverAlteracao(a: AlteracaoOrdem): string {
  const quem = a.minha ? 'Você' : (a.nomeUsuario || 'Alguém');
  return `${quem} ${TEXTO_ACAO[a.tipo] ?? 'alterou a'} O.S. #${a.ordemServicoId}`;
}

// O "sub" do token JWT é o id do usuário logado.
function idDoToken(token: string): number {
  try {
    const parte = token.split('.')[1] ?? '';
    const base64 = parte.replace(/-/g, '+').replace(/_/g, '/');
    const json = globalThis.atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
    const id = Number(JSON.parse(json)?.sub);
    return Number.isInteger(id) ? id : 0;
  } catch {
    return 0;
  }
}

function avisar(alteracao: AlteracaoOrdem | null) {
  for (const ouvinte of [...ouvintes, ...ouvintesPassivos]) {
    try { ouvinte(alteracao); } catch { /* um ouvinte com erro não para os outros */ }
  }
}

function criarConexao(): HubConnection {
  const nova = new HubConnectionBuilder()
    .withUrl(`${API_URL}/notificacaoHub`, {
      accessTokenFactory: async () => (await obterToken()) ?? '',
      transport: HttpTransportType.WebSockets | HttpTransportType.LongPolling,
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 20000, 30000])
    .configureLogging(LogLevel.None)
    .build();

  nova.on('OSAlterada', (id: number, tipo: string, usuarioId: number, nomeUsuario: string) => {
    const ordemServicoId = Number(id);
    if (!Number.isInteger(ordemServicoId) || ordemServicoId <= 0) return;
    avisar({
      ordemServicoId,
      tipo: (tipo || 'alterada') as TipoAlteracao,
      usuarioId: Number(usuarioId) || 0,
      nomeUsuario: typeof nomeUsuario === 'string' ? nomeUsuario : '',
      minha: meuUsuarioId > 0 && Number(usuarioId) === meuUsuarioId,
    });
  });

  nova.onreconnected(() => avisar(null));
  // O reconectar automático desistiu: tenta de novo daqui a pouco.
  nova.onclose(() => agendarNovaTentativa());
  return nova;
}

function agendarNovaTentativa() {
  if (tentativaAgendada || ouvintes.size === 0 || estadoApp !== 'active') return;
  tentativaAgendada = setTimeout(() => {
    tentativaAgendada = null;
    void conectar();
  }, 15000);
}

async function conectar(): Promise<void> {
  if (ouvintes.size === 0 || estadoApp !== 'active') return;
  if (iniciando) return iniciando;
  iniciando = (async () => {
    const token = await obterToken();
    if (!token) return; // sem login, nada a escutar
    meuUsuarioId = idDoToken(token);

    conexao ??= criarConexao();
    if (conexao.state !== HubConnectionState.Disconnected) return;
    try {
      await conexao.start();
      // Reconectou depois de um tempo fora: recarrega o que está aberto.
      if (jaConectou) avisar(null);
      jaConectou = true;
    } catch {
      agendarNovaTentativa();
    }
  })().finally(() => { iniciando = null; });
  return iniciando;
}

async function desconectar() {
  if (tentativaAgendada) { clearTimeout(tentativaAgendada); tentativaAgendada = null; }
  const atual = conexao;
  if (!atual) return;
  if (iniciando) await iniciando.catch(() => undefined);
  if (atual.state !== HubConnectionState.Disconnected) {
    await atual.stop().catch(() => undefined);
  }
}

// App em segundo plano: fecha a conexão (o Android a derrubaria mesmo).
// Voltou: conecta de novo e recarrega as telas.
AppState.addEventListener('change', (proximo) => {
  const anterior = estadoApp;
  estadoApp = proximo;
  if (proximo === 'active' && anterior !== 'active') void conectar();
  else if (proximo !== 'active' && anterior === 'active') void desconectar();
});

export function ouvirAlteracoes(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  void conectar();
  return () => {
    ouvintes.delete(ouvinte);
    if (ouvintes.size === 0) void desconectar();
  };
}

export function ouvirAlteracoesSemConectar(ouvinte: Ouvinte): () => void {
  ouvintesPassivos.add(ouvinte);
  return () => { ouvintesPassivos.delete(ouvinte); };
}

// Use nas telas: chama `aoAlterar` a cada alteração enquanto a tela existe.
// O callback mais recente é sempre usado, sem precisar reassinar.
export function useAlteracoesOrdens(aoAlterar: Ouvinte) {
  const ref = useRef(aoAlterar);
  useEffect(() => { ref.current = aoAlterar; });
  useEffect(() => ouvirAlteracoes((a) => ref.current(a)), []);
}
