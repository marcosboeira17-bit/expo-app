import { obterToken, SessaoInvalidaError } from './auth';

// Histórico de notificações de O.S.
// "minhas" = avisos recebidos por mim (técnico: O.S. destinadas; projetista: O.S. concluídas);
// "todas" = OS novas, visíveis para todos.
const API_URL = 'https://marcosboeira-001-site1.ltempurl.com';

export type EscopoNotificacoes = 'minhas' | 'todas';

export type NotificacaoOS = {
  id: number;
  ordemServicoId: number;
  tituloOrdem: string;
  statusOrdem: string;
  prioridadeOrdem: string;
  tipo: 'atribuida' | 'reatribuida' | 'concluida' | 'pendente' | string;
  mensagem: string;
  dataCriacao: string;
  lida: boolean;
  tecnicoId: number | null;
  tecnicoNome: string | null;
  paraMim: boolean;
};

export type ListaNotificacoes = {
  naoLidas: number;
  itens: NotificacaoOS[];
};

async function requisitar<T>(caminho: string, metodo: 'GET' | 'PATCH' = 'GET'): Promise<T> {
  const token = await obterToken();
  if (!token) throw new SessaoInvalidaError();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const resposta = await fetch(`${API_URL}/api/notificacoes${caminho}`, {
      method: metodo,
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    const dados = await resposta.json().catch(() => null);
    if (resposta.status === 401) throw new SessaoInvalidaError();
    if (resposta.status === 404) {
      throw new Error('O servidor ainda não tem o histórico de notificações. Publique a versão nova do site.');
    }
    if (!resposta.ok) {
      throw new Error(dados?.mensagem ?? `Não foi possível consultar as notificações. HTTP ${resposta.status}.`);
    }
    return dados as T;
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('O servidor demorou para responder. Tente novamente.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function buscarNotificacoes(escopo: EscopoNotificacoes, limite = 50): Promise<ListaNotificacoes> {
  const dados = await requisitar<ListaNotificacoes>(`?escopo=${escopo}&limite=${limite}`);
  return {
    naoLidas: Number(dados?.naoLidas) || 0,
    itens: Array.isArray(dados?.itens) ? dados.itens : [],
  };
}

export async function contarNaoLidas(): Promise<number> {
  const dados = await requisitar<{ naoLidas: number }>('/nao-lidas');
  return Number(dados?.naoLidas) || 0;
}

export async function marcarNotificacaoLida(id: number): Promise<number> {
  const dados = await requisitar<{ naoLidas: number }>(`/${id}/lida`, 'PATCH');
  return Number(dados?.naoLidas) || 0;
}

// Chamado quando a O.S. é aberta no app.
export async function marcarLidasDaOrdem(ordemServicoId: number): Promise<number> {
  const dados = await requisitar<{ naoLidas: number }>(`/ordem/${ordemServicoId}/lida`, 'PATCH');
  return Number(dados?.naoLidas) || 0;
}

export async function marcarTodasLidas(): Promise<number> {
  const dados = await requisitar<{ naoLidas: number }>('/lidas', 'PATCH');
  return Number(dados?.naoLidas) || 0;
}
