import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { SELO_PRAZO, type SituacaoPrazo } from '../services/prazoEntrega';

// Selo do prazo de entrega: "Vence amanhã · 17/12 (Manhã)".
// Tem ícone de calendário para não confundir com a prioridade.
export default function SeloPrazo({ situacao, data }: { situacao: SituacaoPrazo; data?: string }) {
  const selo = SELO_PRAZO[situacao];
  return (
    <View style={[styles.selo, { backgroundColor: selo.fundo, borderColor: selo.borda }]}>
      <Ionicons name={situacao === 'atrasada' ? 'alert-circle-outline' : 'calendar-outline'} size={13} color={selo.cor} />
      <Text style={[styles.texto, { color: selo.cor }]}>
        {selo.texto}{data ? ` · ${data}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  selo: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  texto: {
    fontSize: 12,
    fontWeight: 'bold',
  },
});
