import React from 'react';
import { Text, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

// Rótulo de campo de formulário. Campo obrigatório ganha um asterisco
// pequeno em vermelho, igual ao site, para o técnico saber o que preencher.
export function RotuloCampo({ texto, obrigatorio = false, style }: {
  texto: string;
  obrigatorio?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text style={[styles.label, style]} accessibilityLabel={obrigatorio ? `${texto}, obrigatório` : texto}>
      {texto}
      {obrigatorio && <Text style={styles.asterisco}> *</Text>}
    </Text>
  );
}

// Mensagem em vermelho embaixo do campo que faltou preencher.
export function ErroCampo({ texto }: { texto?: string | null }) {
  if (!texto) return null;
  return <Text style={styles.erro} accessibilityLiveRegion="polite">{texto}</Text>;
}

export const CORES_VALIDACAO = { borda: '#dc2626', fundo: '#fef2f2' };

const styles = StyleSheet.create({
  label: { color: '#334155', fontSize: 13, fontWeight: '600', marginBottom: 7 },
  asterisco: { color: '#dc2626', fontSize: 11, fontWeight: '700' },
  erro: { color: '#dc2626', fontSize: 12, marginTop: 5 },
});
