import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  descreverAlteracao,
  ouvirAlteracoesSemConectar,
  type AlteracaoOrdem,
} from '../services/tempoReal';

// Aviso discreto no topo: "Fulano concluiu a O.S. #12".
// Aparece só para alterações de outras pessoas; tocar abre a O.S.
export default function AvisoTempoReal() {
  const insets = useSafeAreaInsets();
  const [aviso, setAviso] = useState<AlteracaoOrdem | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const parar = ouvirAlteracoesSemConectar((alteracao) => {
      if (!alteracao || alteracao.minha) return;
      setAviso(alteracao);
      if (temporizador.current) clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => setAviso(null), 5000);
    });
    return () => {
      parar();
      if (temporizador.current) clearTimeout(temporizador.current);
    };
  }, []);

  if (!aviso) return null;

  return (
    <Pressable
      accessibilityRole="button"
      style={[styles.aviso, { top: insets.top + 8 }]}
      onPress={() => {
        setAviso(null);
        router.push({ pathname: '/ordem-detalhes', params: { id: String(aviso.ordemServicoId) } });
      }}
    >
      <Ionicons name="sync" size={16} color="#fff" />
      <Text style={styles.texto} numberOfLines={2}>{descreverAlteracao(aviso)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  aviso: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 1000,
    elevation: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(30, 41, 59, 0.94)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  texto: { color: '#fff', fontSize: 13, flex: 1 },
});
