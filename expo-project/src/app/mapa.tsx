import React, { useCallback, useEffect, useState } from 'react';
import { mensagemErro } from '../services/filaOrdens';
import { ActivityIndicator, Alert, Platform, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MapaWebView from '../components/MapaWebView';
import { buscarPerfilUsuario } from '../services/auth';
import {
  compartilhamentoLigado, desligarCompartilhamento, ligarCompartilhamento, listarColegas,
  type ColegaTecnico,
} from '../services/localizacaoTecnicos';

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

  // ===== Técnicos: compartilhar a localização e ver os colegas =====
  const [tecnico, setTecnico] = useState(false);
  const [compartilhando, setCompartilhando] = useState(false);
  const [mudando, setMudando] = useState(false);
  const [colegas, setColegas] = useState<ColegaTecnico[] | undefined>(undefined);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let ativo = true;
    buscarPerfilUsuario()
      .then(async (perfil) => {
        if (!ativo || perfil.funcao !== 'Tecnico') return;
        setTecnico(true);
        setCompartilhando(await compartilhamentoLigado());
      })
      .catch(() => undefined);
    return () => { ativo = false; };
  }, []);

  // Atualiza os colegas a cada 30 s enquanto a tela do mapa está aberta.
  useFocusEffect(useCallback(() => {
    if (!tecnico) return;
    let ativo = true;
    const atualizar = () => {
      listarColegas().then((lista) => { if (ativo) setColegas(lista); }).catch(() => undefined);
    };
    atualizar();
    const intervalo = setInterval(atualizar, 30_000);
    return () => { ativo = false; clearInterval(intervalo); };
  }, [tecnico]));

  const alternarCompartilhamento = useCallback(async (ligar: boolean) => {
    if (mudando) return;
    if (!ligar) {
      setMudando(true);
      try {
        await desligarCompartilhamento();
        setCompartilhando(false);
      } finally {
        setMudando(false);
      }
      return;
    }
    Alert.alert(
      'Compartilhar minha localização',
      'Os outros técnicos vão ver onde você está no mapa, mesmo com o app fechado. '
        + 'Na próxima tela, escolha "Permitir o tempo todo". Uma notificação fixa avisa enquanto estiver ligado.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Ligar',
          onPress: async () => {
            setMudando(true);
            try {
              await ligarCompartilhamento();
              setCompartilhando(true);
            } catch (e) {
              Alert.alert('Localização', mensagemErro(e, 'Não foi possível ligar.'));
            } finally {
              setMudando(false);
            }
          },
        },
      ],
    );
  }, [mudando]);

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

      {tecnico && (
        <View style={styles.faixa}>
          <Ionicons name={compartilhando ? 'radio' : 'radio-outline'} size={20} color={compartilhando ? '#16a34a' : '#64748b'} />
          <View style={{ flex: 1 }}>
            <Text style={styles.faixaTitulo}>Compartilhar minha localização</Text>
            <Text style={styles.faixaTexto}>
              {compartilhando ? 'Ligado: os técnicos veem você no mapa.' : 'Desligado: os colegas não veem você.'}
            </Text>
          </View>
          {mudando
            ? <ActivityIndicator color={AZUL} />
            : <Switch value={compartilhando} onValueChange={(v) => void alternarCompartilhamento(v)}
                trackColor={{ true: '#86efac', false: '#cbd5e1' }} thumbColor={compartilhando ? '#16a34a' : '#f8fafc'} />}
        </View>
      )}

      {Platform.OS === 'web' ? (
        <View style={styles.centro}>
          <Text style={styles.texto}>O mapa do app funciona no APK Android. No computador, use o mapa do sistema web.</Text>
        </View>
      ) : (
        <View style={{ flex: 1, paddingBottom: insets.bottom }}>
          <MapaWebView ponto={ponto} extras={tecnico ? { mostrarColegas: true } : undefined} colegas={tecnico ? colegas : undefined} />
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
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 10 },
  faixaTitulo: { color: '#0f172a', fontSize: 15, fontWeight: 'bold' },
  faixaTexto: { color: '#475569', fontSize: 12, marginTop: 2 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#f1f5f9' },
  texto: { color: '#334155', fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
