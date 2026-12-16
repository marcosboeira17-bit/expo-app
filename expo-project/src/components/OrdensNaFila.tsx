import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { formatarDataHora } from '../services/dadosOffline';
import { enviarFila, excluirDaFila, useFilaOrdens, type OrdemNaFila } from '../services/filaOrdens';

// ==========================================
// O.S. GUARDADAS NO CELULAR (AGUARDANDO ENVIO)
// ==========================================
// Fica no topo da lista de O.S. Cada uma mostra se está esperando
// internet, sendo enviada ou se o servidor recusou (com o motivo).

const AZUL = '#0d47a1';

function Cartao({ ordem, onErro }: { ordem: OrdemNaFila; onErro: (m: string) => void }) {
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const recusada = ordem.situacao === 'erro';
  const enviando = ordem.situacao === 'enviando';

  return (
    <View style={[styles.card, recusada && styles.cardRecusada]}>
      <View style={styles.topo}>
        {ordem.fotos[0] && <Image source={{ uri: ordem.fotos[0].uri }} style={styles.miniatura} />}
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo} numberOfLines={2}>{ordem.dados.titulo}</Text>
          <Text style={styles.detalhe}>
            {[ordem.dados.localServico, ordem.dados.rede, ordem.dados.caixa].filter(Boolean).join(' · ')}
          </Text>
          <Text style={styles.detalhe}>
            Aberta {formatarDataHora(ordem.criadaEm)} · {ordem.fotos.length} foto(s)
          </Text>
        </View>
      </View>

      <View style={[styles.selo, recusada ? styles.seloRecusada : enviando ? styles.seloEnviando : null]}>
        {enviando
          ? <ActivityIndicator size="small" color={AZUL} />
          : <Ionicons name={recusada ? 'alert-circle' : 'time-outline'} size={14} color={recusada ? '#b91c1c' : '#b45309'} />}
        <Text style={[styles.seloTexto, recusada && { color: '#b91c1c' }, enviando && { color: AZUL }]}>
          {enviando ? 'Enviando...' : recusada ? 'Recusada pelo servidor' : 'Aguardando envio'}
        </Text>
      </View>
      {!!ordem.mensagem && <Text style={styles.mensagem}>{ordem.mensagem}</Text>}

      {confirmarExclusao ? (
        <View style={styles.botoes}>
          <Text style={styles.pergunta}>Apagar esta O.S. do celular? Ela não foi enviada.</Text>
          <TouchableOpacity style={[styles.botao, styles.botaoPerigo]} onPress={() => {
            void excluirDaFila(ordem.chaveEnvio).catch(e => onErro(e instanceof Error ? e.message : 'Não foi possível apagar.'));
          }}>
            <Text style={styles.botaoPerigoTexto}>Apagar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.botao} onPress={() => setConfirmarExclusao(false)}>
            <Text style={styles.botaoTexto}>Manter</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.botoes}>
          <TouchableOpacity style={[styles.botao, styles.botaoPrincipal]} disabled={enviando} onPress={() => {
            void enviarFila(true).then(r => {
              if (!r.some(x => x.chaveEnvio === ordem.chaveEnvio)) onErro('Ainda sem internet. A O.S. continua guardada e vai sozinha quando a conexão voltar.');
            });
          }}>
            <Ionicons name="cloud-upload-outline" size={15} color="#fff" />
            <Text style={styles.botaoPrincipalTexto}>Enviar agora</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.botao} disabled={enviando} onPress={() => router.push({ pathname: '/nova-ordem', params: { fila: ordem.chaveEnvio } })}>
            <Text style={styles.botaoTexto}>Corrigir</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.botao} disabled={enviando} onPress={() => setConfirmarExclusao(true)}>
            <Ionicons name="trash-outline" size={15} color="#b91c1c" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default function OrdensNaFila() {
  const fila = useFilaOrdens();
  const [aviso, setAviso] = useState<string | null>(null);
  if (fila.length === 0) return null;

  return (
    <View style={styles.bloco}>
      <View style={styles.cabecalho}>
        <Ionicons name="phone-portrait-outline" size={17} color="#1e3a8a" />
        <Text style={styles.cabecalhoTexto}>Guardadas no celular ({fila.length})</Text>
      </View>
      <Text style={styles.ajuda}>Abertas sem internet. São enviadas sozinhas quando a conexão voltar.</Text>
      {!!aviso && (
        <TouchableOpacity onPress={() => setAviso(null)}>
          <Text style={styles.aviso}>{aviso}</Text>
        </TouchableOpacity>
      )}
      {fila.map(o => <Cartao key={o.chaveEnvio} ordem={o} onErro={setAviso} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { marginBottom: 14, gap: 10 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cabecalhoTexto: { color: '#1e3a8a', fontWeight: 'bold', fontSize: 15 },
  ajuda: { color: '#64748b', fontSize: 12, marginTop: -4 },
  aviso: { backgroundColor: '#fff7ed', color: '#9a3412', padding: 10, borderRadius: 8, fontSize: 13 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#fcd34d', borderStyle: 'dashed', gap: 8 },
  cardRecusada: { borderColor: '#fca5a5' },
  topo: { flexDirection: 'row', gap: 12 },
  miniatura: { width: 56, height: 56, borderRadius: 8, backgroundColor: '#e2e8f0' },
  titulo: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  detalhe: { color: '#64748b', fontSize: 12.5, marginTop: 2 },
  selo: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#fef3c7', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  seloRecusada: { backgroundColor: '#fee2e2' },
  seloEnviando: { backgroundColor: '#dbeafe' },
  seloTexto: { color: '#b45309', fontSize: 12, fontWeight: 'bold' },
  mensagem: { color: '#b91c1c', fontSize: 13 },
  botoes: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pergunta: { color: '#334155', fontSize: 13, width: '100%' },
  botao: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  botaoTexto: { color: '#334155', fontWeight: '600', fontSize: 13 },
  botaoPrincipal: { backgroundColor: AZUL, borderColor: AZUL },
  botaoPrincipalTexto: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  botaoPerigo: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
  botaoPerigoTexto: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
});
