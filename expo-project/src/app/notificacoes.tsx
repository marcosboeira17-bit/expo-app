import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet, Platform, Linking, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sincronizarNotificacoes } from '../services/auth';
import { testarNotificacao } from '../services/notificacoes';

const AZUL = '#0d47a1';
export default function NotificacoesScreen() {
  const insets = useSafeAreaInsets();
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState(false);
  const bloqueio = useRef(false);
  const android = Platform.OS === 'android';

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
      setMensagem(e instanceof Error ? e.message : 'Não foi possível concluir a operação.');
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
      <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.card}>
          <Ionicons name="notifications-outline" color={AZUL} size={36} />
          <Text style={styles.secao}>Avisos de ordens de serviço</Text>
          <Text style={styles.texto}>Receba avisos de novas ordens atribuídas a você, com o som padrão do Android.</Text>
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
        <Text style={styles.rodape}>O histórico de notificações será integrado em uma próxima etapa.</Text>
      </ScrollView>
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
  rodape: { textAlign: 'center', color: '#64748b', fontSize: 12 },
});
