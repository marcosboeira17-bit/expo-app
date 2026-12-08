import React, { useCallback, useRef, useState } from 'react';
import GaleriaFotos from '../components/GaleriaFotos';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  buscarOrdemPorId,
  iniciarOrdemServico,
  type OrdemServico,
} from '../services/ordensServico';

const AZUL = '#0d47a1';

function formatarData(data: string | null) {
  if (!data) return 'Não informada';
  const valor = new Date(data);
  if (Number.isNaN(valor.getTime())) return 'Data inválida';
  return valor.toLocaleDateString('pt-BR');
}

function nomeStatus(status: string) {
  switch (status) {
    case 'Nova': return 'Nova';
    case 'EmAndamento': return 'Em andamento';
    case 'Concluida': return 'Concluída';
    case 'Arquivada': return 'Arquivada';
    default: return status;
  }
}

function Campo({ titulo, valor }: {
  titulo: string;
  valor?: string | number | null;
}) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{titulo}</Text>
      <Text style={styles.valor}>
        {valor === null || valor === undefined || valor === ''
          ? 'Não informado' : String(valor)}
      </Text>
    </View>
  );
}

export default function OrdemDetalhesScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [ordem, setOrdem] = useState<OrdemServico | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [erroInicio, setErroInicio] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  // Evita envios duplicados e respostas de uma tela que já perdeu o foco.
  const sessaoTela = useRef(0);
  const operacao = useRef<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      sessaoTela.current += 1;
      const sessao = sessaoTela.current;

      async function carregar() {
        setCarregando(true);
        setErro(null);
        setOrdem(null);
        setConfirmando(false);
        setSucesso(null);
        setErroInicio(null);
        setIniciando(false);

        try {
          const numero = Number(id);
          if (!Number.isInteger(numero) || numero <= 0) {
            throw new Error('Número da ordem inválido.');
          }
          const dados = await buscarOrdemPorId(numero);
          if (ativo) setOrdem(dados);
        } catch (e) {
          if (ativo) {
            setErro(e instanceof Error ? e.message : 'Erro ao consultar a ordem.');
          }
        } finally {
          if (ativo) setCarregando(false);
        }
      }

      void carregar();
      return () => {
        ativo = false;
        if (sessaoTela.current === sessao) sessaoTela.current += 1;
      };
    }, [id, tentativa])
  );

  function solicitarInicio() {
    if (!ordem || ordem.status !== 'Nova' || iniciando) return;
    setErroInicio(null);
    setSucesso(null);
    setConfirmando(true);
  }

  async function confirmarInicio() {
    if (!ordem || ordem.status !== 'Nova' || operacao.current !== null) return;

    const ordemId = ordem.id;
    const sessao = sessaoTela.current;
    operacao.current = sessao;
    setConfirmando(false);
    setIniciando(true);
    setErroInicio(null);
    setSucesso(null);

    try {
      const resultado = await iniciarOrdemServico(ordemId);
      if (sessaoTela.current !== sessao) return;

      // Atualiza a tela somente após a confirmação da API.
      setOrdem(anterior => anterior?.id === ordemId
        ? { ...anterior, status: resultado.status }
        : anterior);
      setSucesso(resultado.mensagem);
    } catch (e) {
      if (sessaoTela.current === sessao) {
        setErroInicio(e instanceof Error ? e.message : 'Não foi possível iniciar a O.S.');
      }
    } finally {
      if (operacao.current === sessao) operacao.current = null;
      if (sessaoTela.current === sessao) setIniciando(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.voltar, iniciando && styles.desabilitado]}
          disabled={iniciando}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitulo}>Detalhes da O.S.</Text>
          <Text style={styles.headerSubtitulo}>Ordem de serviço #{id}</Text>
        </View>
      </View>

      {carregando ? (
        <View style={styles.centro}>
          <ActivityIndicator size="large" color={AZUL} />
          <Text style={styles.info}>Carregando ordem de serviço...</Text>
        </View>
      ) : erro ? (
        <View style={styles.centro}>
          <Ionicons name="alert-circle-outline" size={42} color="#dc2626" />
          <Text style={styles.erro}>{erro}</Text>
          <TouchableOpacity style={styles.botaoVoltar} onPress={() => setTentativa(v => v + 1)}>
            <Text style={styles.botaoTexto}>Tentar novamente</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.botaoVoltar} onPress={() => router.back()}>
            <Text style={styles.botaoTexto}>Voltar para a lista</Text>
          </TouchableOpacity>
        </View>
      ) : ordem ? (
        <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 30 }]}>
          {/* IDENTIFICAÇÃO E STATUS */}
          <View style={styles.card}>
            <Text style={styles.numero}>ORDEM DE SERVIÇO #{ordem.id}</Text>
            <Text style={styles.titulo}>{ordem.titulo}</Text>
            <View style={styles.statusContainer}>
              <Ionicons name="ellipse" size={12} color={
                ordem.status === 'Concluida' ? '#16a34a' :
                ordem.status === 'EmAndamento' ? '#f59e0b' : '#2563eb'
              } />
              <Text style={styles.statusTexto}>{nomeStatus(ordem.status)}</Text>
            </View>

            {/* INICIAR ORDEM DE SERVIÇO */}
            {ordem.status === 'Nova' && (
              <>
                {!confirmando ? (
                  <TouchableOpacity
                    style={[styles.botaoIniciar, iniciando && styles.desabilitado]}
                    onPress={solicitarInicio}
                    disabled={iniciando}
                    accessibilityRole="button"
                  >
                    {iniciando ? <ActivityIndicator color="#fff" /> :
                      <Ionicons name="play-circle-outline" size={24} color="#fff" />}
                    <Text style={styles.botaoTexto}>
                      {iniciando ? 'Iniciando O.S...' : 'Iniciar O.S.'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.confirmacao}>
                    <Text style={styles.confirmacaoTitulo}>Iniciar ordem de serviço?</Text>
                    <Text style={styles.confirmacaoTexto}>
                      O status será alterado para Em andamento no sistema.
                    </Text>
                    <View style={styles.acoesConfirmacao}>
                      <TouchableOpacity style={styles.botaoCancelar} onPress={() => setConfirmando(false)}>
                        <Text style={styles.cancelarTexto}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.botaoIniciar, styles.botaoConfirmar]} onPress={() => void confirmarInicio()}>
                        <Text style={styles.botaoTexto}>Confirmar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </>
            )}

            {sucesso && (
              <View style={[styles.mensagem, styles.mensagemSucesso]} accessibilityLiveRegion="polite">
                <Ionicons name="checkmark-circle-outline" size={24} color="#15803d" />
                <Text style={styles.sucessoTexto}>{sucesso}</Text>
              </View>
            )}
            {erroInicio && (
              <View style={[styles.mensagem, styles.mensagemErro]} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={24} color="#dc2626" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.erroInicioTexto}>{erroInicio}</Text>
                  <TouchableOpacity onPress={() => setTentativa(v => v + 1)} style={{ marginTop: 8 }}>
                    <Text style={styles.atualizarTexto}>Atualizar ordem</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* SERVIÇO */}
          <View style={styles.card}>
            <Text style={styles.secao}>Informações do serviço</Text>
            <Campo titulo="Local do serviço" valor={ordem.localServico} />
            <Campo titulo="Descrição" valor={ordem.descricao} />
            <Campo titulo="Prioridade" valor={ordem.prioridade} />
            <Campo titulo="Observações" valor={ordem.observacoes} />
          </View>

          {/* DATAS */}
          <View style={styles.card}>
            <Text style={styles.secao}>Datas</Text>
            <Campo titulo="Data de abertura" valor={formatarData(ordem.dataAbertura)} />
            <Campo titulo="Data de conclusão" valor={formatarData(ordem.dataConclusao)} />
          </View>

          {/* RESPONSÁVEIS */}
          <View style={styles.card}>
            <Text style={styles.secao}>Responsáveis</Text>
            <Campo titulo="Técnico responsável (ID)" valor={ordem.tecnicoResponsavelId} />
            <Campo titulo="Operador (ID)" valor={ordem.operadorId} />
            <Campo titulo="Projetista (ID)" valor={ordem.projetistaId} />
          </View>

          {/* EVIDÊNCIAS FOTOGRÁFICAS — componente original, sem alterações */}
          <GaleriaFotos ordemServicoId={ordem.id} />
        </ScrollView>
      ) : (
        <View style={styles.centro}>
          <Text style={styles.info}>Ordem não encontrada.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { backgroundColor: AZUL, paddingHorizontal: 20, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 14 },
  voltar: { padding: 5 },
  headerTitulo: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  headerSubtitulo: { color: '#dbeafe', fontSize: 12, marginTop: 5 },
  conteudo: { padding: 16, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  numero: { color: AZUL, fontSize: 12, fontWeight: 'bold', marginBottom: 8 },
  titulo: { fontSize: 21, fontWeight: 'bold', color: '#0f172a' },
  statusContainer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  statusTexto: { fontSize: 14, color: '#334155', fontWeight: '600' },
  secao: { fontSize: 17, fontWeight: 'bold', color: AZUL, marginBottom: 18 },
  campo: { marginBottom: 18 },
  label: { fontSize: 12, color: '#64748b', marginBottom: 5 },
  valor: { fontSize: 15, color: '#0f172a', lineHeight: 22 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  info: { color: '#64748b', marginTop: 12, textAlign: 'center' },
  erro: { color: '#dc2626', textAlign: 'center', marginTop: 12 },
  botaoVoltar: { backgroundColor: AZUL, borderRadius: 10, padding: 14, marginTop: 20 },
  botaoTexto: { color: '#fff', fontWeight: 'bold' },
  botaoIniciar: { backgroundColor: AZUL, borderRadius: 10, padding: 14, marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  desabilitado: { opacity: 0.65 },
  confirmacao: { backgroundColor: '#eff6ff', borderRadius: 10, padding: 14, marginTop: 18, borderWidth: 1, borderColor: '#bfdbfe' },
  confirmacaoTitulo: { color: AZUL, fontWeight: 'bold', fontSize: 15 },
  confirmacaoTexto: { color: '#334155', fontSize: 14, marginTop: 8, lineHeight: 20 },
  acoesConfirmacao: { flexDirection: 'row', gap: 10, marginTop: 14 },
  botaoCancelar: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#94a3b8', padding: 12, alignItems: 'center', justifyContent: 'center' },
  cancelarTexto: { color: '#334155', fontWeight: 'bold' },
  botaoConfirmar: { flex: 1, marginTop: 0, padding: 12 },
  mensagem: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, padding: 12, marginTop: 16, borderWidth: 1 },
  mensagemSucesso: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  sucessoTexto: { color: '#15803d', flex: 1, fontWeight: '600' },
  mensagemErro: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  erroInicioTexto: { color: '#b91c1c', lineHeight: 20 },
  atualizarTexto: { color: AZUL, fontWeight: 'bold' },
});
