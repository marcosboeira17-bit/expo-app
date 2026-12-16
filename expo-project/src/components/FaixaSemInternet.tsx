import React, { useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { formatarDataHora, marcarOffline, useEstadoConexao } from '../services/dadosOffline';
import { useAcoesFila, useFilaOrdens } from '../services/filaOrdens';

// ==========================================
// FAIXA "SEM INTERNET"
// ==========================================
// Aparece quando a tela está mostrando a cópia guardada no celular
// e/ou quando há O.S. abertas sem internet esperando para enviar.
// irParaFila: tocar leva para a lista de O.S. (onde ficam as guardadas).

export default function FaixaSemInternet({ irParaFila = false, arredondada = false }: { irParaFila?: boolean; arredondada?: boolean }) {
  const { offline, dadosDe } = useEstadoConexao();
  const fila = useFilaOrdens();
  const acoes = useAcoesFila();
  const aguardando = fila.length + acoes.length;

  // O celular já sabe que está sem rede: mostra a faixa sem esperar a consulta falhar.
  useEffect(() => {
    let parar: (() => void) | null = null;
    void import('expo-network').then(async Network => {
      const atual = await Network.getNetworkStateAsync().catch(() => null);
      if (atual && (atual.isConnected === false || atual.isInternetReachable === false)) marcarOffline();
      const s = Network.addNetworkStateListener(rede => {
        if (rede.isConnected === false || rede.isInternetReachable === false) marcarOffline();
      });
      parar = () => s.remove();
    }).catch(() => undefined);
    return () => { parar?.(); };
  }, []);

  if (!offline && aguardando === 0) return null;

  const partes: string[] = [];
  if (offline) partes.push(dadosDe ? `mostrando dados salvos de ${formatarDataHora(dadosDe)}` : 'mostrando dados salvos no celular');
  if (fila.length > 0) partes.push(offline ? `${fila.length} O.S. nova(s) aguardando envio` : `${fila.length} O.S. guardada(s) no celular`);
  if (acoes.length > 0) partes.push(`${acoes.length} início/conclusão aguardando envio`);

  const conteudo = (
    <View style={[styles.faixa, !offline && styles.faixaFila, arredondada && styles.arredondada]}>
      <Ionicons name={offline ? 'cloud-offline-outline' : 'cloud-upload-outline'} size={18} color={offline ? '#92400e' : '#1e40af'} />
      <Text style={[styles.texto, !offline && styles.textoFila]}>
        <Text style={styles.forte}>{offline ? 'Sem internet' : 'Aguardando envio'}</Text>
        {' · '}{partes.join(' · ')}
      </Text>
      {irParaFila && aguardando > 0 && <Ionicons name="chevron-forward" size={16} color={offline ? '#92400e' : '#1e40af'} />}
    </View>
  );

  if (irParaFila && aguardando > 0) {
    return (
      <TouchableOpacity activeOpacity={0.8} onPress={() => router.push('/ordens')}>
        {conteudo}
      </TouchableOpacity>
    );
  }
  return conteudo;
}

const styles = StyleSheet.create({
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fef3c7', borderBottomWidth: 1, borderBottomColor: '#fcd34d', paddingHorizontal: 14, paddingVertical: 9 },
  faixaFila: { backgroundColor: '#dbeafe', borderBottomColor: '#93c5fd' },
  texto: { flex: 1, color: '#92400e', fontSize: 12.5, lineHeight: 17 },
  textoFila: { color: '#1e3a8a' },
  forte: { fontWeight: 'bold' },
  arredondada: { borderRadius: 10, borderWidth: 1, marginBottom: 14 },
});
