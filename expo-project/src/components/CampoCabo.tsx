import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RotuloCampo, ErroCampo, CORES_VALIDACAO } from './RotuloCampo';
import { FIBRAS_CABO, NENHUM_CABO, TIPOS_CABO } from '../constants/cabosOpticos';

// Cabo óptico (solicitado na abertura / utilizado no fechamento): tipo + quantidade de fibras.
// "Sem cabo" dispensa as fibras.
export default function CampoCabo({ tipo, fibras, onChange, erro, desabilitado = false, rotulo = 'Cabo utilizado' }: {
  tipo: string;
  fibras: number | null;
  onChange: (v: { tipo: string; fibras: number | null }) => void;
  erro?: string | null;
  desabilitado?: boolean;
  rotulo?: string;
}) {
  const [aberto, setAberto] = useState<'tipo' | 'fibras' | null>(null);
  const precisaFibras = !!tipo && tipo !== NENHUM_CABO;

  return (
    <View style={styles.campo}>
      <RotuloCampo texto={rotulo} obrigatorio />
      <TouchableOpacity
        style={[styles.seletor, !!erro && !tipo && styles.comErro]}
        onPress={() => setAberto('tipo')}
        disabled={desabilitado}
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}: ${tipo || 'não escolhido'}`}
      >
        <Ionicons name="git-commit-outline" size={18} color="#64748b" style={{ marginRight: 8 }} />
        <Text style={[styles.texto, !tipo && styles.placeholder]}>{tipo || 'Selecione o tipo de cabo'}</Text>
        <Ionicons name="chevron-down" size={18} color="#64748b" />
      </TouchableOpacity>

      {precisaFibras && (
        <View style={{ marginTop: 12 }}>
          <RotuloCampo texto="Quantidade de fibras" obrigatorio />
          <TouchableOpacity
            style={[styles.seletor, !!erro && !fibras && styles.comErro]}
            onPress={() => setAberto('fibras')}
            disabled={desabilitado}
            accessibilityRole="button"
            accessibilityLabel={`Quantidade de fibras: ${fibras ?? 'não escolhida'}`}
          >
            <Text style={[styles.texto, !fibras && styles.placeholder]}>{fibras ? `${fibras} F.O` : 'Selecione'}</Text>
            <Ionicons name="chevron-down" size={18} color="#64748b" />
          </TouchableOpacity>
        </View>
      )}
      <ErroCampo texto={erro} />

      <Modal visible={aberto !== null} transparent animationType="fade" onRequestClose={() => setAberto(null)}>
        <TouchableOpacity style={styles.fundo} activeOpacity={1} onPress={() => setAberto(null)}>
          <View style={styles.cartao}>
            <Text style={styles.titulo}>{aberto === 'fibras' ? 'Quantidade de fibras' : rotulo}</Text>
            <ScrollView style={{ maxHeight: 440 }}>
              {aberto === 'tipo' && TIPOS_CABO.map(t => (
                <TouchableOpacity key={t} style={styles.opcao} onPress={() => {
                  onChange({ tipo: t, fibras: t === NENHUM_CABO ? null : fibras });
                  setAberto(null);
                }}>
                  <Text style={[styles.opcaoTexto, t === tipo && styles.opcaoAtiva]}>{t}</Text>
                  {t === tipo && <Ionicons name="checkmark" size={18} color="#0d47a1" />}
                </TouchableOpacity>
              ))}
              {aberto === 'fibras' && FIBRAS_CABO.map(f => (
                <TouchableOpacity key={f} style={styles.opcao} onPress={() => { onChange({ tipo, fibras: f }); setAberto(null); }}>
                  <Text style={[styles.opcaoTexto, f === fibras && styles.opcaoAtiva]}>{f} F.O</Text>
                  {f === fibras && <Ionicons name="checkmark" size={18} color="#0d47a1" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  campo: { marginTop: 14, marginBottom: 4 },
  seletor: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, minHeight: 48, flexDirection: 'row', alignItems: 'center' },
  comErro: { borderColor: CORES_VALIDACAO.borda, backgroundColor: CORES_VALIDACAO.fundo },
  texto: { flex: 1, fontSize: 15, color: '#0f172a' },
  placeholder: { color: '#94a3b8' },
  fundo: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 24 },
  cartao: { backgroundColor: '#fff', borderRadius: 16, padding: 18, maxWidth: 460, width: '100%', alignSelf: 'center' },
  titulo: { fontSize: 17, fontWeight: 'bold', color: '#0f172a', marginBottom: 8 },
  opcao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  opcaoTexto: { color: '#334155', fontSize: 15 },
  opcaoAtiva: { color: '#0d47a1', fontWeight: '700' },
});
