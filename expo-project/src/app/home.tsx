import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  Image,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Alert,
  Platform,
  Animated,
  useWindowDimensions,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buscarResumo, ResumoDashboard } from '../services/dashboard';
import { removerToken, sincronizarNotificacoes } from '../services/auth';
import { contarNaoLidas } from '../services/historicoNotificacoes';
import { useAlteracoesOrdens } from '../services/tempoReal';
import PrazoEntrega from '../components/PrazoEntrega';

const AZUL = '#0d47a1';
const AZUL_ESCURO = '#0a1f4d';

type Icone = React.ComponentProps<typeof Ionicons>['name'];

type CardResumoProps = {
  titulo: string;
  valor: string;
  icone: Icone;
  cor: string;
  filtro: string;
};

function CardResumo({
  titulo,
  valor,
  icone,
  cor,
  filtro,
}: CardResumoProps) {
  return (
    <TouchableOpacity
      style={styles.cardResumo}
      activeOpacity={0.7}
      onPress={() => router.push({ pathname: '/ordens', params: { filtro } })}
      accessibilityRole="button"
      accessibilityLabel={`Ver ordens: ${titulo}`}
    >
      <View
        style={[
          styles.iconeResumo,
          { backgroundColor: cor + '18' },
        ]}
      >
        <Ionicons name={icone} size={25} color={cor} />
      </View>

      <Text style={styles.valorResumo}>{valor}</Text>
      <Text style={styles.tituloResumo}>{titulo}</Text>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: larguraTela } = useWindowDimensions();
  // Rolagem: a faixa grande sobe junto com a tela e uma barra compacta aparece no topo.
  const [rolagem] = useState(() => new Animated.Value(0));
  const [alturaFaixa, setAlturaFaixa] = useState(300);
  const [resumo, setResumo] = useState<ResumoDashboard | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [naoLidas, setNaoLidas] = useState(0);

  const carregarResumo = useCallback(async (atualizacao = false) => {
    if (atualizacao) setAtualizando(true);
    else setCarregando(true);
    setErro(null);
    try {
      const dados = await buscarResumo();
      setResumo(dados);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao consultar o dashboard.');
      setResumo(null);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void carregarResumo();
    // Número de O.S. destinadas a mim ainda não vistas.
    void contarNaoLidas().then(setNaoLidas).catch(() => setNaoLidas(0));
    if (Platform.OS === 'android') {
      void sincronizarNotificacoes().catch(() => {
        console.warn('Não foi possível registrar as notificações. Tente pela tela Notificações.');
      });
    }
  }, [carregarResumo]));

  // Alguém alterou uma O.S.: atualiza os números sem mostrar carregando.
  useAlteracoesOrdens(() => {
    void buscarResumo().then(setResumo).catch(() => undefined);
    void contarNaoLidas().then(setNaoLidas).catch(() => undefined);
  });

  function sair() {
    Alert.alert(
      'Sair da conta',
      'Deseja retornar à tela de login?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          onPress: async () => {
            try {
              await removerToken();
              router.replace('/');
            } catch {
              Alert.alert('Erro', 'Não foi possível encerrar a sessão.');
            }
          },
        },
      ]
    );
  }

  // Esquema da rede balanceada GPON (OLT -> SPLITTER 1/2 -> CTO 1/8 -> ONUs) na faixa do topo.
  const largo = larguraTela >= 700;
  // Tamanho do desenho (proporção 1000 x 270): ao lado da marca no tablet, largura toda no celular.
  const PROPORCAO_REDE = 270 / 1000;
  let larguraRede = largo ? larguraTela - 40 - 300 - 16 - 41 : larguraTela - 40;
  if (largo && larguraRede * PROPORCAO_REDE > 200) larguraRede = 200 / PROPORCAO_REDE;
  const alturaRede = larguraRede * PROPORCAO_REDE;
  const marca = (
    <View style={styles.marca}>
      <Image
        source={require('../../assets/images/logo.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <View style={styles.marcaTexto}>
        <Text style={styles.nomeSistema}>INFRA SYSTEM</Text>
        <Text style={styles.descricaoSistema}>Gestão de infraestrutura óptica</Text>
      </View>
    </View>
  );
  const botaoSair = (
    <TouchableOpacity
      onPress={sair}
      style={styles.botaoSair}
      accessibilityLabel="Sair da conta"
    >
      <Ionicons name="log-out-outline" size={25} color="#fff" />
    </TouchableOpacity>
  );
  const rede = (
    <Image
      source={require('../../assets/images/rede-balanceada.png')}
      style={{ width: larguraRede, height: alturaRede }}
      resizeMode="contain"
      accessibilityLabel="Esquema de rede balanceada: OLT, splitter 1/2, CEO 1 e CEO 2 com splitter 1/8 e 8 CTOs cada, todas com -18 dBm"
    />
  );

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={AZUL_ESCURO}
      />

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: rolagem } } }],
          { useNativeDriver: true },
        )}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => void carregarResumo(true)}
            colors={[AZUL]}
            tintColor={AZUL}
          />
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
      >
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + 12 },
          ]}
          onLayout={e => setAlturaFaixa(e.nativeEvent.layout.height)}
        >
          {/* Fundo azul-marinho em degradê, no estilo da capa do app. */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Image
              source={require('../../assets/images/faixa-gradiente.png')}
              style={styles.fundoFaixa}
              resizeMode="stretch"
            />
          </View>

          {largo ? (
            // Tablet: marca à esquerda, esquema da rede balanceada à direita.
            <View style={styles.headerLargo}>
              <View style={styles.colunaMarca}>
                {marca}
              </View>
              <View style={styles.redeLargo}>{rede}</View>
              {botaoSair}
            </View>
          ) : (
            // Celular: esquema da rede embaixo da marca.
            <>
              <View style={styles.headerSuperior}>
                {marca}
                {botaoSair}
              </View>
              <View style={styles.redeEstreito}>{rede}</View>
            </>
          )}
        </View>

        <View style={styles.conteudo}>
        <Text style={styles.tituloSecao}>
          Visão geral
        </Text>

        <Text style={styles.subtituloSecao}>
          Resumo das ordens de serviço
        </Text>

        {carregando && <ActivityIndicator color={AZUL} style={{ marginBottom: 12 }} />}
        {erro && <Text style={styles.erro}>{erro}</Text>}
        <View style={styles.gridResumo}>
          <CardResumo
            titulo="Pendentes"
            filtro="Pendente"
            valor={resumo ? String(resumo.pendentes ?? 0) : "--"}
            icone="alert-circle-outline"
            cor="#dc2626"
          />

          <CardResumo
            titulo="Novas"
            filtro="Nova"
            valor={resumo ? String(resumo.novas) : "--"}
            icone="add-circle-outline"
            cor="#2563eb"
          />

          <CardResumo
            titulo="Em andamento"
            filtro="EmAndamento"
            valor={resumo ? String(resumo.emAndamento) : "--"}
            icone="time-outline"
            cor="#f59e0b"
          />

          <CardResumo
            titulo="Concluídas"
            filtro="Concluida"
            valor={resumo ? String(resumo.concluidas) : "--"}
            icone="checkmark-circle-outline"
            cor="#16a34a"
          />
        </View>

        {/* O.S. que vencem amanhã, hoje ou estão atrasadas (e o aviso ao abrir o app). */}
        <PrazoEntrega />

        <Text style={styles.tituloSecao}>
          Acesso rápido
        </Text>

        <TouchableOpacity
          style={styles.acaoPrincipal}
          onPress={() => router.push('/ordens')}
          activeOpacity={0.8}
        >
          <View style={styles.acaoPrincipalIcone}>
            <Ionicons
              name="clipboard-outline"
              size={28}
              color="#fff"
            />
          </View>

          <View style={styles.acaoTexto}>
            <Text style={styles.acaoPrincipalTitulo}>
              Ordens de serviço
            </Text>

            <Text style={styles.acaoPrincipalDescricao}>
              Consultar e acompanhar serviços
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={22}
            color="#fff"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.acao}
          onPress={() => router.push('/mapa')}
          activeOpacity={0.8}
        >
          <View style={styles.acaoIcone}>
            <Ionicons
              name="map-outline"
              size={26}
              color={AZUL}
            />
          </View>

          <View style={styles.acaoTexto}>
            <Text style={styles.acaoTitulo}>
              Mapa
            </Text>

            <Text style={styles.acaoDescricao}>
              Ruas, bairros e caixas de fibra
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color="#94a3b8"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.acao}
          onPress={() => router.push('/nova-ordem')}
          activeOpacity={0.8}
        >
          <View style={styles.acaoIcone}>
            <Ionicons
              name="add-circle-outline"
              size={26}
              color={AZUL}
            />
          </View>

          <View style={styles.acaoTexto}>
            <Text style={styles.acaoTitulo}>
              Nova ordem de serviço
            </Text>

            <Text style={styles.acaoDescricao}>
              Registrar uma nova atividade
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color="#94a3b8"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.acao}
          onPress={() => router.push('/notificacoes')}
          activeOpacity={0.8}
        >
          <View style={styles.acaoIcone}>
            <Ionicons
              name="notifications-outline"
              size={26}
              color={AZUL}
            />
          </View>

          <View style={styles.acaoTexto}>
            <View style={styles.tituloComContador}>
              <Text style={styles.acaoTitulo}>
                Notificações
              </Text>
              {naoLidas > 0 && (
                <View style={styles.contador}>
                  <Text style={styles.contadorTexto}>
                    {naoLidas > 99 ? '99+' : naoLidas}
                  </Text>
                </View>
              )}
            </View>

            <Text style={styles.acaoDescricao}>
              O.S. destinadas a você e OS novas
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color="#94a3b8"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.acao}
          onPress={() => router.push('/perfil')}
          activeOpacity={0.8}
        >
          <View style={styles.acaoIcone}>
            <Ionicons
              name="person-circle-outline"
              size={26}
              color={AZUL}
            />
          </View>

          <View style={styles.acaoTexto}>
            <Text style={styles.acaoTitulo}>
              Meu perfil
            </Text>

            <Text style={styles.acaoDescricao}>
              Informações do usuário
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color="#94a3b8"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.acao}
          onPress={() => router.push('/guia-tecnico')}
          activeOpacity={0.8}
        >
          <View style={styles.acaoIcone}>
            <Ionicons
              name="book-outline"
              size={26}
              color={AZUL}
            />
          </View>

          <View style={styles.acaoTexto}>
            <Text style={styles.acaoTitulo}>
              Guia técnico
            </Text>

            <Text style={styles.acaoDescricao}>
              Redes, fibras, splitters e roteadores
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color="#94a3b8"
          />
        </TouchableOpacity>

        <View style={styles.rodape}>
          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.logoRodape}
            resizeMode="contain"
          />

          <Text style={styles.rodapeTexto}>
            INFRA SYSTEM
          </Text>

          <Text style={styles.rodapeSubtexto}>
            Gerenciamento de Infraestrutura Óptica
          </Text>
        </View>
        </View>
      </Animated.ScrollView>

      {/* Faixa do status bar sempre escura (o conteúdo passa por baixo ao rolar). */}
      <View style={[styles.faixaStatus, { height: insets.top }]} pointerEvents="none" />

      {/* Barra compacta: desce quando a faixa grande sai da tela. */}
      <Animated.View
        style={[
          styles.barraCompacta,
          {
            paddingTop: insets.top,
            height: insets.top + 56,
            transform: [{
              translateY: rolagem.interpolate({
                inputRange: [Math.max(0, alturaFaixa - 120), Math.max(1, alturaFaixa - 56)],
                outputRange: [-(insets.top + 56), 0],
                extrapolate: 'clamp',
              }),
            }],
          },
        ]}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image
            source={require('../../assets/images/faixa-gradiente.png')}
            style={styles.fundoFaixa}
            resizeMode="stretch"
          />
        </View>
        <Image
          source={require('../../assets/images/logo.png')}
          style={styles.logoCompacto}
          resizeMode="contain"
        />
        <View style={styles.marcaTexto}>
          <Text style={styles.tituloCompacto}>Painel de controle</Text>
          <Text style={styles.descricaoSistema}>INFRA SYSTEM</Text>
        </View>
        {botaoSair}
      </Animated.View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },

  header: {
    backgroundColor: AZUL_ESCURO,
    overflow: 'hidden',
    paddingHorizontal: 20,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },

  headerSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  marca: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  logo: {
    width: 60,
    height: 60,
    borderRadius: 14,
  },

  marcaTexto: {
    flex: 1,
    marginLeft: 12,
  },

  nomeSistema: {
    color: '#fff',
    fontSize: 19,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },

  descricaoSistema: {
    color: '#dbeafe',
    fontSize: 11,
    marginTop: 4,
  },

  botaoSair: {
    padding: 8,
  },

  headerLargo: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },

  colunaMarca: {
    width: 300,
    justifyContent: 'center',
  },

  redeLargo: {
    flex: 1,
    marginLeft: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },

  redeEstreito: {
    marginTop: 16,
  },

  fundoFaixa: {
    width: '100%',
    height: '100%',
  },




  faixaStatus: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: AZUL_ESCURO,
    zIndex: 1,
  },

  barraCompacta: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    elevation: 6,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: AZUL_ESCURO,
  },

  logoCompacto: {
    width: 36,
    height: 36,
    borderRadius: 9,
  },

  tituloCompacto: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  conteudo: {
    paddingHorizontal: 20,
    paddingTop: 25,
  },

  tituloSecao: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 6,
  },

  subtituloSecao: {
    color: '#64748b',
    fontSize: 13,
    marginBottom: 18,
  },

  gridResumo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 28,
  },

  cardResumo: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
  },

  iconeResumo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },

  valorResumo: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#0f172a',
  },

  tituloResumo: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 5,
  },

  acaoPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AZUL,
    padding: 18,
    borderRadius: 16,
    marginTop: 15,
    marginBottom: 12,
  },

  acaoPrincipalIcone: {
    marginRight: 14,
  },

  acaoPrincipalTitulo: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  acaoPrincipalDescricao: {
    color: '#dbeafe',
    fontSize: 12,
    marginTop: 5,
  },

  acaoTexto: {
    flex: 1,
  },

  acao: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },

  acaoIcone: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },

  acaoTitulo: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1e293b',
  },

  acaoDescricao: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 5,
  },

  erro: {
    color: '#b91c1c',
    marginBottom: 14,
    fontSize: 13,
  },

  rodape: {
    alignItems: 'center',
    paddingTop: 25,
    paddingBottom: 15,
  },

  logoRodape: {
    width: 42,
    height: 42,
    borderRadius: 10,
    marginBottom: 10,
  },

  rodapeTexto: {
    color: AZUL,
    fontSize: 13,
    fontWeight: 'bold',
  },

  rodapeSubtexto: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 5,
    textAlign: 'center',
  },
  tituloComContador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contador: {
    backgroundColor: '#dc3545',
    borderRadius: 10,
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    alignItems: 'center',
  },
  contadorTexto: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
