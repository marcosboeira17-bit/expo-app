import React, { useCallback, useState, useRef } from 'react';
import { mensagemErro } from '../services/filaOrdens';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  StyleSheet, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  buscarPerfilUsuario, removerToken, SessaoInvalidaError, type PerfilUsuario,
} from '../services/auth';

const AZUL = '#0d47a1';
type Icone = React.ComponentProps<typeof Ionicons>['name'];

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'SI';
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}

function nomeFuncao(funcao: string) {
  return funcao === 'Tecnico' ? 'Técnico' : funcao;
}

function Campo({ icone, titulo, valor }: {
  icone: Icone; titulo: string; valor?: string | null;
}) {
  return (
    <View style={styles.campo}>
      <View style={styles.iconeCampo}>
        <Ionicons name={icone} size={21} color={AZUL} />
      </View>
      <View style={styles.textoCampo}>
        <Text style={styles.label}>{titulo}</Text>
        <Text style={styles.valor}>{valor?.trim() || 'Não informado'}</Text>
      </View>
    </View>
  );
}

export default function PerfilScreen() {
  const insets = useSafeAreaInsets();
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [sessaoInvalida, setSessaoInvalida] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [erroSaida, setErroSaida] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const bloqueioSaida = useRef(false);

  useFocusEffect(useCallback(() => {
    let ativo = true;
    async function carregar() {
      setCarregando(true);
      setErro(null);
      setSessaoInvalida(false);
      setPerfil(null);
      try {
        const dados = await buscarPerfilUsuario();
        if (ativo) setPerfil(dados);
      } catch (e) {
        if (!ativo) return;
        setSessaoInvalida(e instanceof SessaoInvalidaError);
        setErro(mensagemErro(e, 'Não foi possível consultar o perfil.'));
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, [tentativa]));

  async function sair() {
    if (bloqueioSaida.current) return;
    bloqueioSaida.current = true;
    setSaindo(true);
    setErroSaida(null);
    try {
      await removerToken();
      setPerfil(null);
      router.replace('/');
    } catch {
      setErroSaida('Não foi possível encerrar a sessão. Tente novamente.');
    } finally {
      bloqueioSaida.current = false;
      setSaindo(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.voltar}
          disabled={saindo} accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={25} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitulo}>Meu perfil</Text>
          <Text style={styles.headerSubtitulo}>Infra System</Text>
        </View>
      </View>

      {carregando ? (
        <View style={styles.centro}>
          <ActivityIndicator size="large" color={AZUL} />
          <Text style={styles.info}>Carregando perfil...</Text>
        </View>
      ) : erro || !perfil ? (
        <View style={styles.centro}>
          <Ionicons name="alert-circle-outline" size={42} color="#dc2626" />
          <Text style={styles.erro}>{erro || 'Perfil não encontrado.'}</Text>
          <TouchableOpacity style={styles.botaoPrimario}
            disabled={saindo}
            onPress={() => sessaoInvalida ? void sair() : setTentativa(v => v + 1)}>
            {saindo ? <ActivityIndicator color="#fff" /> : (
              <Text style={styles.textoPrimario}>
                {sessaoInvalida ? 'Voltar ao login' : 'Tentar novamente'}
              </Text>
            )}
          </TouchableOpacity>
          {!!erroSaida && <Text style={styles.erro}>{erroSaida}</Text>}
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 25 }]}
          refreshControl={<RefreshControl refreshing={carregando}
            onRefresh={() => setTentativa(v => v + 1)} tintColor={AZUL} colors={[AZUL]} />}>
          <View style={styles.cartaoPerfil}>
            <View style={styles.avatar}>
              <Text style={styles.iniciais}>{iniciais(perfil.nome)}</Text>
            </View>
            <Text style={styles.nome}>{perfil.nome}</Text>
            <Text style={styles.funcao}>{nomeFuncao(perfil.funcao)}</Text>
            {perfil.administrador && (
              <View style={styles.admin}>
                <Ionicons name="shield-checkmark-outline" size={17} color="#fff" />
                <Text style={styles.adminTexto}>Administrador</Text>
              </View>
            )}
          </View>
          <View style={styles.card}>
            <Text style={styles.secao}>Informações pessoais</Text>
            <Campo icone="person-outline" titulo="Nome completo" valor={perfil.nome} />
            <Campo icone="mail-outline" titulo="E-mail" valor={perfil.email} />
            <Campo icone="call-outline" titulo="Telefone" valor={perfil.telefone} />
            <Campo icone="briefcase-outline" titulo="Função" valor={nomeFuncao(perfil.funcao)} />
            <Campo icone="shield-checkmark-outline" titulo="Permissão" valor={perfil.administrador ? 'Administrador' : 'Usuário padrão'} />
            <View style={styles.conta}>
              <Ionicons name="checkmark-circle" size={21} color="#15803d" />
              <Text style={styles.contaTexto}>Conta ativa</Text>
            </View>
          </View>
          <View style={styles.card}>
            <Text style={styles.secao}>Conta</Text>
            {!confirmarSaida ? (
              <TouchableOpacity style={styles.botaoSair} accessibilityRole="button"
                onPress={() => { setErroSaida(null); setConfirmarSaida(true); }}>
                <Ionicons name="log-out-outline" size={23} color="#dc2626" />
                <Text style={styles.sairTexto}>Sair da conta</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.confirmacao}>
                <Text style={styles.valor}>Deseja encerrar sua sessão?</Text>
                <View style={styles.acoes}>
                  <TouchableOpacity style={styles.cancelar} disabled={saindo}
                    onPress={() => setConfirmarSaida(false)}>
                    <Text style={styles.valor}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.confirmar, saindo && { opacity: 0.6 }]}
                    disabled={saindo} onPress={() => void sair()}>
                    {saindo ? <ActivityIndicator color="#fff" /> : <Text style={styles.textoPrimario}>Sair</Text>}
                  </TouchableOpacity>
                </View>
              </View>
            )}
            {!!erroSaida && <Text style={styles.erro}>{erroSaida}</Text>}
          </View>
          <Text style={styles.rodape}>INFRA SYSTEM • Gestão de infraestrutura óptica</Text>
          {/* Crédito exigido pela licença dos dados do mapa (ODbL); o mapa não mostra o botão ⓘ. */}
          <Text style={[styles.rodape, { marginTop: 4, fontSize: 11 }]}>Dados do mapa: © colaboradores do OpenStreetMap</Text>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { backgroundColor: AZUL, paddingHorizontal: 20, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 14 },
  voltar: { padding: 6 },
  headerTitulo: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  headerSubtitulo: { color: '#dbeafe', fontSize: 12, marginTop: 5 },
  conteudo: { padding: 16, gap: 15, width: '100%', maxWidth: 700, alignSelf: 'center' },
  cartaoPerfil: { backgroundColor: AZUL, borderRadius: 16, padding: 24, alignItems: 'center', gap: 9 },
  avatar: { width: 82, height: 82, borderRadius: 41, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  iniciais: { fontSize: 29, fontWeight: 'bold', color: AZUL },
  nome: { color: '#fff', fontSize: 23, fontWeight: 'bold', textAlign: 'center' },
  funcao: { color: '#dbeafe', fontSize: 15 },
  admin: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#ffffff25', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  adminTexto: { color: '#fff', fontWeight: '600', fontSize: 13 },
  card: { backgroundColor: '#fff', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  secao: { color: AZUL, fontSize: 17, fontWeight: 'bold', marginBottom: 12 },
  campo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  iconeCampo: { backgroundColor: '#eff6ff', width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  textoCampo: { flex: 1 },
  label: { fontSize: 12, color: '#64748b', marginBottom: 4 },
  valor: { fontSize: 15, color: '#0f172a', fontWeight: '500' },
  conta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  contaTexto: { color: '#15803d', fontWeight: '600' },
  botaoSair: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  sairTexto: { color: '#dc2626', fontWeight: 'bold', fontSize: 15 },
  confirmacao: { gap: 15 },
  acoes: { flexDirection: 'row', gap: 10 },
  cancelar: { flex: 1, padding: 13, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center' },
  confirmar: { flex: 1, padding: 13, borderRadius: 10, backgroundColor: '#b91c1c', alignItems: 'center' },
  botaoPrimario: { marginTop: 18, backgroundColor: AZUL, padding: 14, borderRadius: 10, alignItems: 'center' },
  textoPrimario: { color: '#fff', fontWeight: 'bold' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  info: { color: '#64748b', textAlign: 'center', marginTop: 12 },
  erro: { color: '#dc2626', textAlign: 'center', marginTop: 12 },
  rodape: { color: '#64748b', textAlign: 'center', fontSize: 12 },
});
