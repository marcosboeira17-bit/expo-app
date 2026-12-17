import React, { useState, useRef, useCallback, useEffect } from 'react';
import { mensagemErro } from '../services/filaOrdens';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet, Platform, Linking, FlatList, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buscarPerfilUsuario, sincronizarNotificacoes, SessaoInvalidaError } from '../services/auth';
import { testarNotificacao } from '../services/notificacoes';
import { useAlteracoesOrdens } from '../services/tempoReal';
import {
  buscarNotificacoes, marcarNotificacaoLida, marcarTodasLidas,
  type EscopoNotificacoes, type NotificacaoOS,
} from '../services/historicoNotificacoes';

const NOMES_STATUS: Record<string, string> = {
  Nova: 'Nova', EmAndamento: 'Em andamento', Concluida: 'Concluída', Arquivada: 'Arquivada', Pendente: 'Pendente',
};
const CORES_STATUS: Record<string, string> = {
  Nova: '#0d6efd', EmAndamento: '#b98900', Concluida: '#198754', Arquivada: '#64748b', Pendente: '#dc3545',
};

function formatarData(valor: string): string {
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const AZUL = '#0d47a1';
export default function NotificacoesScreen() {
  const insets = useSafeAreaInsets();
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState(false);
  const bloqueio = useRef(false);
  const android = Platform.OS === 'android';

  // Histórico: "Minhas" (avisos recebidos por mim) e "OS novas" (todos veem).
  const [aba, setAba] = useState<EscopoNotificacoes | null>(null);
  const [itens, setItens] = useState<NotificacaoOS[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [mostrarAparelho, setMostrarAparelho] = useState(false);

  // Técnico (O.S. destinadas a ele) e projetista (O.S. concluídas) abrem em "Minhas";
  // os outros perfis em "OS novas".
  const [projetista, setProjetista] = useState(false);
  useEffect(() => {
    buscarPerfilUsuario()
      .then((perfil) => {
        const funcao = perfil.funcao.toLowerCase();
        const ehProjetista = funcao.startsWith('projet');
        setProjetista(ehProjetista);
        setAba(funcao.startsWith('tec') || ehProjetista ? 'minhas' : 'todas');
      })
      .catch(() => setAba('todas'));
  }, []);

  const carregar = useCallback(async (atualizacao = false) => {
    if (!aba) return;
    if (atualizacao) setAtualizando(true); else setCarregando(true);
    setErroLista(null);
    try {
      const dados = await buscarNotificacoes(aba);
      setItens(dados.itens);
      setNaoLidas(dados.naoLidas);
    } catch (e) {
      if (e instanceof SessaoInvalidaError) { router.replace('/'); return; }
      setErroLista(mensagemErro(e, 'Não foi possível carregar as notificações.'));
    } finally {
      setCarregando(false); setAtualizando(false);
    }
  }, [aba]);

  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  // Alguém alterou uma O.S. (nova, concluída, pendente...): atualiza a lista.
  useAlteracoesOrdens(() => {
    if (!aba) return;
    void buscarNotificacoes(aba).then((dados) => {
      setItens(dados.itens);
      setNaoLidas(dados.naoLidas);
    }).catch(() => undefined);
  });

  function abrirOrdem(item: NotificacaoOS) {
    if (item.paraMim && !item.lida) {
      setItens((atual) => atual.map((n) => (n.id === item.id ? { ...n, lida: true } : n)));
      setNaoLidas((q) => Math.max(0, q - 1));
      void marcarNotificacaoLida(item.id).then(setNaoLidas).catch(() => undefined);
    }
    router.push({ pathname: '/ordem-detalhes', params: { id: String(item.ordemServicoId) } });
  }

  async function lerTodas() {
    try {
      const restantes = await marcarTodasLidas();
      setNaoLidas(restantes);
      setItens((atual) => atual.map((n) => (n.paraMim ? { ...n, lida: true } : n)));
    } catch (e) {
      setErroLista(mensagemErro(e, 'Não foi possível marcar como lidas.'));
    }
  }

  async function executar(acao: 'registrar' | 'testar') {
    if (bloqueio.current || !android) return;
    bloqueio.current = true;
    setOcupado(true); setErro(false); setMensagem('');
    try {
      if (acao === 'registrar') {
        const resultado = await sincronizarNotificacoes();
        if (resultado === 'registrado') setMensagem('Dispositivo registrado com sucesso no servidor.');
        else if (resultado === 'sem-permissao') setMensagem('Permita notificações nas configurações do Android.');
        else setMensagem('Faça login no aplicativo Android para registrar o dispositivo.');
      } else {
        const ok = await testarNotificacao();
        setMensagem(ok ? 'Teste local solicitado. Confira o aviso e o som do Android.' : 'Permissão de notificações não concedida.');
      }
    } catch (e) {
      setErro(true);
      setMensagem(mensagemErro(e, 'Não foi possível concluir a operação.'));
    } finally {
      bloqueio.current = false; setOcupado(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.voltar} accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.titulo}>Notificações</Text><Text style={styles.subtitulo}>Infra System</Text></View>
      </View>
      <View style={styles.abas}>
        {(['minhas', 'todas'] as const).map((chave) => (
          <TouchableOpacity key={chave} style={[styles.aba, aba === chave && styles.abaAtiva]} onPress={() => setAba(chave)} accessibilityRole="tab" accessibilityState={{ selected: aba === chave }}>
            <Text style={[styles.abaTexto, aba === chave && styles.abaTextoAtivo]}>{chave === 'minhas' ? 'Minhas' : 'OS novas'}</Text>
            {chave === 'minhas' && naoLidas > 0 && <View style={styles.contador}><Text style={styles.contadorTexto}>{naoLidas}</Text></View>}
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={itens}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => void carregar(true)} colors={[AZUL]} />}
        ListHeaderComponent={<>
          {aba === 'minhas' && naoLidas > 0 && (
            <TouchableOpacity style={styles.lerTodas} onPress={() => void lerTodas()}>
              <Ionicons name="checkmark-done-outline" size={18} color={AZUL} /><Text style={styles.lerTodasTexto}>Marcar todas como lidas</Text>
            </TouchableOpacity>
          )}
          {!!erroLista && <Text style={[styles.aviso, styles.erro]}>{erroLista}</Text>}
          {(carregando || !aba) && <ActivityIndicator color={AZUL} style={{ marginVertical: 20 }} />}
        </>}
        ListEmptyComponent={!carregando && aba && !erroLista ? (
          <Text style={styles.vazio}>{aba === 'minhas'
            ? (projetista ? 'Nenhuma O.S. concluída para revisar ainda.' : 'Nenhuma O.S. foi destinada a você ainda.')
            : 'Nenhuma O.S. foi destinada a técnicos ainda.'}</Text>
        ) : null}
        renderItem={({ item }) => {
          const naoLida = item.paraMim && !item.lida;
          const cor = CORES_STATUS[item.statusOrdem] ?? '#64748b';
          return (
            <TouchableOpacity style={[styles.item, naoLida && styles.itemNaoLido]} onPress={() => abrirOrdem(item)} activeOpacity={0.8}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.linha}>
                  {naoLida && <View style={styles.ponto} />}
                  <Text style={styles.itemTitulo} numberOfLines={2}>O.S. #{item.ordemServicoId} - {item.tituloOrdem}</Text>
                </View>
                <Text style={styles.itemTexto} numberOfLines={2}>
                  {aba === 'minhas'
                    ? item.mensagem
                    : `${item.tipo === 'reatribuida' ? 'Passada para' : 'Destinada a'} ${item.tecnicoNome ?? 'técnico'}${item.paraMim ? ' (você)' : ''}`}
                </Text>
                <View style={styles.linha}>
                  <Text style={[styles.status, { color: cor, borderColor: cor }]}>{NOMES_STATUS[item.statusOrdem] ?? item.statusOrdem}</Text>
                  <Text style={styles.data}>{formatarData(item.dataCriacao)}</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </TouchableOpacity>
          );
        }}
        ListFooterComponent={<>
          <TouchableOpacity style={styles.secundario} onPress={() => setMostrarAparelho((v) => !v)}>
            <Text style={styles.secundarioTexto}>{mostrarAparelho ? 'Esconder configurações do aparelho' : 'Configurar avisos neste aparelho'}</Text>
          </TouchableOpacity>
          {mostrarAparelho && (
            <View style={styles.card}>
              <Ionicons name="notifications-outline" color={AZUL} size={36} />
              <Text style={styles.secao}>Avisos de ordens de serviço</Text>
              <Text style={styles.texto}>{projetista
                ? 'Receba avisos quando uma ordem for concluída e precisar da sua revisão, com o som padrão do Android.'
                : 'Receba avisos de novas ordens atribuídas a você e de ordens que voltaram como pendentes, com o som padrão do Android.'}</Text>
              {android ? <>
                <TouchableOpacity style={[styles.botao, ocupado && styles.desabilitado]} disabled={ocupado} onPress={() => void executar('registrar')}>
                  <Ionicons name="phone-portrait-outline" size={22} color="#fff" /><Text style={styles.botaoTexto}>Registrar / atualizar dispositivo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.botao, ocupado && styles.desabilitado]} disabled={ocupado} onPress={() => void executar('testar')}>
                  <Ionicons name="volume-high-outline" size={22} color="#fff" /><Text style={styles.botaoTexto}>Testar som da notificação</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.secundario} onPress={() => void Linking.openSettings().catch(() => { setErro(true); setMensagem('Não foi possível abrir as configurações.'); })}>
                  <Text style={styles.secundarioTexto}>Abrir configurações do Android</Text>
                </TouchableOpacity>
              </> : <Text style={styles.aviso}>Os testes de notificações estão disponíveis no APK Android, não no navegador.</Text>}
              {ocupado && <ActivityIndicator color={AZUL} style={{ marginTop: 15 }} />}
              {!!mensagem && <Text accessibilityLiveRegion="polite" style={[styles.aviso, erro && styles.erro]}>{mensagem}</Text>}
            </View>
          )}
        </>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { backgroundColor: AZUL, paddingHorizontal: 20, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 14 },
  voltar: { padding: 5 },
  titulo: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  subtitulo: { color: '#dbeafe', fontSize: 12, marginTop: 5 },
  conteudo: { padding: 16, gap: 15 },
  card: { backgroundColor: '#fff', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 14 },
  secao: { color: AZUL, fontWeight: 'bold', fontSize: 19 },
  texto: { color: '#334155', fontSize: 15, lineHeight: 22 },
  botao: { backgroundColor: AZUL, borderRadius: 12, padding: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  botaoTexto: { color: '#fff', fontWeight: 'bold', fontSize: 14, flexShrink: 1 },
  desabilitado: { opacity: 0.6 },
  secundario: { paddingVertical: 10, alignItems: 'center' },
  secundarioTexto: { color: AZUL, fontWeight: '600' },
  aviso: { backgroundColor: '#eff6ff', color: '#1e40af', padding: 12, borderRadius: 10, lineHeight: 21 },
  erro: { backgroundColor: '#fef2f2', color: '#b91c1c' },
  abas: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  aba: { flex: 1, paddingVertical: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, borderBottomWidth: 3, borderColor: 'transparent' },
  abaAtiva: { borderColor: AZUL },
  abaTexto: { color: '#64748b', fontWeight: '600', fontSize: 15 },
  abaTextoAtivo: { color: AZUL },
  contador: { backgroundColor: '#dc3545', borderRadius: 10, minWidth: 20, paddingHorizontal: 6, paddingVertical: 1, alignItems: 'center' },
  contadorTexto: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  lerTodas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  lerTodasTexto: { color: AZUL, fontWeight: '600' },
  vazio: { textAlign: 'center', color: '#64748b', marginTop: 30, fontSize: 15 },
  item: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', borderLeftWidth: 4, borderLeftColor: '#cbd5e1', flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemNaoLido: { borderLeftColor: AZUL, backgroundColor: '#f5f9ff' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ponto: { width: 9, height: 9, borderRadius: 5, backgroundColor: AZUL },
  itemTitulo: { color: '#0f172a', fontWeight: 'bold', fontSize: 15, flexShrink: 1 },
  itemTexto: { color: '#475569', fontSize: 13, lineHeight: 19 },
  status: { fontSize: 11, fontWeight: 'bold', borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  data: { color: '#64748b', fontSize: 12 },
});
