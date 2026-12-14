import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MapaWebView from '../components/MapaWebView';

const AZUL = '#0d47a1';

export default function MapaScreen() {
  const insets = useSafeAreaInsets();
  // Vindo do detalhe da O.S.: abre o mapa no ponto salvo.
  const params = useLocalSearchParams<{ lat?: string; lon?: string; titulo?: string; local?: string }>();
  const latPonto = Number(params.lat);
  const lonPonto = Number(params.lon);
  const ponto = params.lat && params.lon && Number.isFinite(latPonto) && Number.isFinite(lonPonto)
    ? { lat: latPonto, lon: lonPonto, titulo: params.titulo || 'Localização da O.S.', linhas: params.local ? [`Local: ${params.local}`] : [] }
    : null;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.voltar} accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>Mapa</Text>
          <Text style={styles.subtitulo} numberOfLines={1}>{ponto ? ponto.titulo : 'Ruas, bairros e caixas'}</Text>
        </View>
      </View>

      {Platform.OS === 'web' ? (
        <View style={styles.centro}>
          <Text style={styles.texto}>O mapa do app funciona no APK Android. No computador, use o mapa do sistema web.</Text>
        </View>
      ) : (
        <View style={{ flex: 1, paddingBottom: insets.bottom }}>
          <MapaWebView ponto={ponto} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1d2230' },
  header: { backgroundColor: AZUL, paddingHorizontal: 20, paddingBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  voltar: { padding: 5 },
  titulo: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  subtitulo: { color: '#dbeafe', fontSize: 12, marginTop: 5 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#f1f5f9' },
  texto: { color: '#334155', fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
