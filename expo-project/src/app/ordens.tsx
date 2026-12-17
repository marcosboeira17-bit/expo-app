
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  Modal,
  ScrollView,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  buscarOrdensServico,
  OrdemServico,
} from '../services/ordensServico';
import { useAlteracoesOrdens } from '../services/tempoReal';
import { aoEnviarOrdens, useAcoesFila, mensagemErro } from '../services/filaOrdens';
import FaixaSemInternet from '../components/FaixaSemInternet';
import OrdensNaFila from '../components/OrdensNaFila';
import { SELO_PRAZO, situacaoPrazo, textoDataEntrega } from '../services/prazoEntrega';
import SeloPrazo from '../components/SeloPrazo';

type Filtro = 'Todas' | 'Nova' | 'EmAndamento' | 'Pendente' | 'Concluida' | 'Arquivada';

const FILTROS: { valor: Filtro; titulo: string }[] = [
  { valor: 'Todas', titulo: 'Todas' },
  { valor: 'Nova', titulo: 'Novas' },
  { valor: 'EmAndamento', titulo: 'Em andamento' },
  { valor: 'Pendente', titulo: 'Pendentes' },
  { valor: 'Concluida', titulo: 'Concluídas' },
  { valor: 'Arquivada', titulo: 'Arquivadas' },
];

function filtroValido(valor?: string | string[]): Filtro {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return FILTROS.some((f) => f.valor === v) ? (v as Filtro) : 'Todas';
}

function nomeStatus(status: string) {
  switch (status) {
    case 'Nova': return 'Nova';
    case 'EmAndamento': return 'Em andamento';
    case 'Concluida': return 'Concluída';
    case 'Pendente': return 'Pendente';
    case 'Arquivada': return 'Arquivada';
    default: return status;
  }
}

function corStatus(status: string) {
  switch (status) {
    case 'Nova': return '#2563eb';
    case 'EmAndamento': return '#d97706';
    case 'Concluida': return '#16a34a';
    case 'Pendente': return '#dc2626';
    default: return '#64748b';
  }
}

export default function OrdensScreen() {
  const insets = useSafeAreaInsets();

  const [ordens, setOrdens] = useState<OrdemServico[]>([]);
  const [pesquisa, setPesquisa] = useState('');
  // Filtro por rede ('' = todas) e a lista de redes aberta.
  const [rede, setRede] = useState('');
  const [escolhendoRede, setEscolhendoRede] = useState(false);
  const { filtro: filtroInicial } = useLocalSearchParams<{ filtro?: string }>();
  const [filtro, setFiltro] = useState<Filtro>(filtroValido(filtroInicial));

  // Ao chegar pelo cartão da Visão geral, já abre no status do cartão.
  useEffect(() => {
    if (filtroInicial) setFiltro(filtroValido(filtroInicial));
  }, [filtroInicial]);
  const [carregando, setCarregando] = useState(true);
  // Iniciar/concluir feitos sem internet: a lista já mostra o novo status.
  const acoesFila = useAcoesFila();
  function statusExibido(o: OrdemServico): { status: string; aguardando: boolean } {
    const minhas = acoesFila.filter(a => a.ordemId === o.id);
    if (minhas.some(a => a.tipo === 'concluir')) return { status: 'Concluida', aguardando: true };
    if (minhas.length && o.status === 'Nova') return { status: 'EmAndamento', aguardando: true };
    return { status: o.status, aguardando: false };
  }
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // As arquivadas vêm da API só quando o filtro "Arquivadas" está ativo.
  const verArquivadas = filtro === 'Arquivada';

  const carregar = useCallback(async () => {
    setErro(null);

    try {
      const dados = await buscarOrdensServico(verArquivadas);
      setOrdens(dados);
    } catch (e) {
      setErro(
        mensagemErro(e, 'Erro ao consultar ordens.')
      );
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, [verArquivadas]);

  useFocusEffect(
    useCallback(() => {
      setCarregando(true);
      carregar();
    }, [carregar])
  );

  // Alguém alterou uma O.S.: atualiza a lista sem perder filtro e pesquisa.
  useAlteracoesOrdens(() => { void carregar(); });

  // Redes que aparecem nas O.S. carregadas.
  const redes = useMemo(() => {
    const mapa = new Map<string, string>();
    ordens.forEach(o => {
      const nome = o.rede?.trim();
      if (nome && !mapa.has(nome.toLocaleLowerCase('pt-BR'))) mapa.set(nome.toLocaleLowerCase('pt-BR'), nome);
    });
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  }, [ordens]);
  // O.S. guardadas sem internet foram enviadas: atualiza a lista.
  useEffect(() => aoEnviarOrdens(() => { void carregar(); }), [carregar]);

  const ordensFiltradas = ordens.filter(o => {
    const correspondeFiltro =
      filtro === 'Todas'
        ? o.status !== 'Arquivada'
        : o.status === filtro;

    const termo = pesquisa.toLocaleLowerCase('pt-BR').trim();

    const correspondePesquisa =
      o.titulo.toLocaleLowerCase('pt-BR').includes(termo) ||
      o.localServico.toLocaleLowerCase('pt-BR').includes(termo) ||
      (o.rede ?? '').toLocaleLowerCase('pt-BR').includes(termo) ||
      (o.caixa ?? '').toLocaleLowerCase('pt-BR').includes(termo) ||
      String(o.id).includes(termo);

    const correspondeRede = !rede ||
      (o.rede ?? '').trim().toLocaleLowerCase('pt-BR') === rede.toLocaleLowerCase('pt-BR');

    return correspondeFiltro && correspondePesquisa && correspondeRede;
  });

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.voltar}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>

        <View>
          <Text style={styles.titulo}>Ordens de Serviço</Text>
          <Text style={styles.subtitulo}>
            {ordensFiltradas.length} ordens encontradas
          </Text>
        </View>
      </View>

      <FaixaSemInternet />

      <View style={styles.pesquisa}>
        <Ionicons name="search" size={20} color="#64748b" />
        <TextInput
          style={styles.input}
          placeholder="Pesquisar título, local, rede ou número"
          value={pesquisa}
          onChangeText={setPesquisa}
        />
      </View>

      <View style={styles.linhaRede}>
        <TouchableOpacity
          style={[styles.botaoRede, !!rede && styles.botaoRedeAtivo]}
          onPress={() => setEscolhendoRede(true)}
          accessibilityRole="button"
          accessibilityLabel={rede ? `Filtrando pela rede ${rede}` : 'Filtrar por rede'}
        >
          <Ionicons name="git-network-outline" size={16} color={rede ? '#fff' : '#334155'} />
          <Text style={[styles.botaoRedeTexto, !!rede && styles.botaoRedeTextoAtivo]}>
            {rede ? `Rede ${rede}` : 'Todas as redes'}
          </Text>
          <Ionicons name="chevron-down" size={15} color={rede ? '#fff' : '#64748b'} />
        </TouchableOpacity>
        {!!rede && (
          <TouchableOpacity onPress={() => setRede('')} hitSlop={10} accessibilityLabel="Limpar filtro de rede">
            <Text style={styles.limparRede}>Limpar</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.botaoNovaOs}
          onPress={() => router.push('/nova-ordem')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Nova ordem de serviço"
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.botaoNovaOsTexto}>O.S.</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={escolhendoRede} transparent animationType="fade" onRequestClose={() => setEscolhendoRede(false)}>
        <TouchableOpacity style={styles.modalFundo} activeOpacity={1} onPress={() => setEscolhendoRede(false)}>
          <View style={styles.modalCartao}>
            <Text style={styles.modalTitulo}>Filtrar por rede</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {['', ...redes].map(nome => (
                <TouchableOpacity
                  key={nome || '__todas'}
                  style={styles.opcaoRede}
                  onPress={() => { setRede(nome); setEscolhendoRede(false); }}
                >
                  <Text style={[styles.opcaoRedeTexto, nome === rede && styles.opcaoRedeAtiva]}>
                    {nome ? `Rede ${nome}` : 'Todas as redes'}
                  </Text>
                  {nome === rede && <Ionicons name="checkmark" size={18} color="#0d47a1" />}
                </TouchableOpacity>
              ))}
              {redes.length === 0 && <Text style={styles.info}>Nenhuma O.S. com rede nesta lista.</Text>}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      <View style={styles.filtros}>
        {FILTROS.map(item => (
          <TouchableOpacity
            key={item.valor}
            onPress={() => setFiltro(item.valor)}
            style={[
              styles.filtro,
              filtro === item.valor && styles.filtroAtivo,
            ]}
          >
            <Text
              style={[
                styles.filtroTexto,
                filtro === item.valor && styles.filtroTextoAtivo,
              ]}
            >
              {item.titulo}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {carregando ? (
        <View style={styles.centro}>
          <ActivityIndicator size="large" color="#0d47a1" />
          <Text style={styles.info}>Carregando ordens...</Text>
        </View>
      ) : erro ? (
        <ScrollView contentContainerStyle={[styles.lista, { flexGrow: 1 }]}>
        {/* Sem internet e sem lista guardada: as O.S. guardadas no celular aparecem mesmo assim. */}
        <OrdensNaFila />
        <View style={styles.centro}>
          <Ionicons
            name="alert-circle-outline"
            size={40}
            color="#dc2626"
          />
          <Text style={styles.info}>{erro}</Text>
          <TouchableOpacity onPress={() => {
            setCarregando(true);
            carregar();
          }}>
            <Text style={styles.tentar}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
        </ScrollView>
      ) : (
        <FlatList
          data={ordensFiltradas}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={[
            styles.lista,
            { paddingBottom: insets.bottom + 20 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={() => {
                setAtualizando(true);
                carregar();
              }}
            />
          }
          ListHeaderComponent={<OrdensNaFila />}
          ListEmptyComponent={
            <Text style={styles.info}>
              Nenhuma ordem encontrada.
            </Text>
          }
          renderItem={({ item }) => {
            const prazo = situacaoPrazo(item);
            return (
            <View style={[
              styles.card,
              // Faixa colorida à esquerda: a O.S. vence amanhã, hoje ou está atrasada.
              prazo && { borderLeftWidth: 5, borderLeftColor: SELO_PRAZO[prazo].borda },
            ]}>
              <View style={styles.cardTopo}>
                <Text style={styles.cardTitulo}>
                  OS #{item.id} — {item.titulo}
                  {!!item.rede?.trim() && <Text style={styles.redeTitulo}>{'  ·  '}{item.rede.trim()}</Text>}
                </Text>
              </View>

              <Text style={[
                styles.status,
                { color: corStatus(statusExibido(item).status) },
              ]}>
                {nomeStatus(statusExibido(item).status)}
                {statusExibido(item).aguardando ? ' · aguardando envio' : ''}
              </Text>

              {prazo && (
                <View style={styles.seloPrazo}>
                  <SeloPrazo situacao={prazo} data={textoDataEntrega(item)} />
                </View>
              )}

              {item.excluida === true && (
                <View style={styles.seloExcluida}>
                  <Ionicons name="trash-outline" size={13} color="#9b2c2c" />
                  <Text style={styles.seloExcluidaTexto}>Excluída</Text>
                </View>
              )}

              <View style={styles.linha}>
                <Ionicons
                  name="location-outline"
                  size={17}
                  color="#64748b"
                />
                <Text style={styles.local}>
                  {item.localServico}
                </Text>
              </View>

              <Text style={styles.prioridade}>
                Prioridade: {item.prioridade}
              </Text>

              {/* Prévia do serviço a executar */}
              {!!item.descricao?.trim() && (
                <Text style={styles.previa} numberOfLines={2}>
                  <Text style={styles.previaRotulo}>Problema: </Text>{item.descricao.trim()}
                </Text>
              )}
              {!!item.observacoes?.trim() && (
                <Text style={styles.previa} numberOfLines={2}>
                  <Text style={styles.previaRotulo}>Obs./Solicitação: </Text>{item.observacoes.trim()}
                </Text>
              )}

    <TouchableOpacity
  onPress={() => {
    router.push({
      pathname: '/ordem-detalhes',
      params: {
        id: String(item.id),
      },
    });
  }}
  activeOpacity={0.7}
>
  <Text style={styles.detalhes}>
    Ver detalhes ›
  </Text>
</TouchableOpacity>
            </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  header: {
    backgroundColor: '#0d47a1',
    paddingHorizontal: 20,
    paddingBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  voltar: {
    padding: 5,
  },
  titulo: {
    fontSize: 21,
    color: '#fff',
    fontWeight: 'bold',
  },
  subtitulo: {
    color: '#dbeafe',
    marginTop: 5,
    fontSize: 12,
  },
  pesquisa: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 16,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  input: {
    flex: 1,
    height: 50,
    marginLeft: 10,
  },
  filtros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  filtro: {
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 20,
  },
  filtroAtivo: {
    backgroundColor: '#0d47a1',
  },
  filtroTexto: {
    fontSize: 12,
    color: '#334155',
  },
  filtroTextoAtivo: {
    color: '#fff',
    fontWeight: 'bold',
  },
  lista: {
    paddingHorizontal: 16,
  },
  centro: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  info: {
    color: '#64748b',
    textAlign: 'center',
    marginTop: 12,
  },
  tentar: {
    color: '#0d47a1',
    fontWeight: 'bold',
    marginTop: 15,
  },
  card: {
    backgroundColor: '#fff',
    padding: 18,
    borderRadius: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTopo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cardTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0f172a',
    flex: 1,
  },
  status: {
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 10,
  },
  seloPrazo: {
    marginTop: 6,
  },
  seloExcluida: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#fbeaea',
    borderWidth: 1,
    borderColor: '#f1c4c4',
  },
  seloExcluidaTexto: {
    color: '#9b2c2c',
    fontSize: 12,
    fontWeight: 'bold',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  local: {
    color: '#64748b',
    fontSize: 13,
    flex: 1,
  },
  prioridade: {
    color: '#475569',
    fontSize: 13,
    marginTop: 10,
  },
  redeTitulo: { color: '#0d47a1', fontWeight: '700' },
  previa: { color: '#475569', fontSize: 13, marginTop: 6, lineHeight: 18 },
  previaRotulo: { color: '#1e293b', fontWeight: '600' },
  linhaRede: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: -6, marginBottom: 10 },
  botaoRede: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  botaoRedeAtivo: { backgroundColor: '#0d47a1', borderColor: '#0d47a1' },
  botaoRedeTexto: { color: '#334155', fontSize: 13, fontWeight: '600' },
  botaoRedeTextoAtivo: { color: '#fff' },
  limparRede: { color: '#0d47a1', fontWeight: '600', fontSize: 13 },
  botaoNovaOs: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#1e6bff', borderRadius: 20, paddingLeft: 12, paddingRight: 16, paddingVertical: 8, elevation: 4, shadowColor: '#1e6bff', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  botaoNovaOsTexto: { color: '#fff', fontSize: 14, fontWeight: '800', letterSpacing: 0.3 },
  modalFundo: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 24 },
  modalCartao: { backgroundColor: '#fff', borderRadius: 16, padding: 18, maxWidth: 460, width: '100%', alignSelf: 'center' },
  modalTitulo: { fontSize: 17, fontWeight: 'bold', color: '#0f172a', marginBottom: 8 },
  opcaoRede: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  opcaoRedeTexto: { color: '#334155', fontSize: 15 },
  opcaoRedeAtiva: { color: '#0d47a1', fontWeight: '700' },
  detalhes: {
    color: '#0d47a1',
    fontWeight: 'bold',
    textAlign: 'right',
    marginTop: 15,
  },
});
