import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as Location from 'expo-location';

import { MAPA_HTML } from '../mapa/mapaHtml.generated';
import { listarCidades, obterCaixas, obterRuasCidade, type CidadeMapa } from '../services/mapa';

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
  const pontoJson = JSON.stringify(ponto);
  const webview = useRef<WebView>(null);
  const cidades = useRef<CidadeMapa[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const js = useCallback((codigo: string) => {
    webview.current?.injectJavaScript(`${codigo};true;`);
  }, []);

  const iniciar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await listarCidades();
      cidades.current = lista.cidades;
      const aviso = lista.offline ? 'Sem internet: mostrando o mapa salvo no celular.' : '';
      js(`window.iniciarMapa(${JSON.stringify(lista.cidades)}, ${JSON.stringify(aviso)}, ${pontoJson})`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir o mapa.');
    } finally {
      setCarregando(false);
    }
  }, [js, pontoJson]);

  const enviarCidade = useCallback(async (id: number) => {
    const cidade = cidades.current.find((c) => c.id === id);
    if (!cidade) return;
    try {
      const { texto, antigo } = await obterRuasCidade(cidade);
      js(`window.receberCidade(${id}, ${texto})`);
      if (antigo) js(`window.mostrarAviso(${JSON.stringify('Sem internet: mapa salvo pode estar desatualizado.')}, 6)`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'erro desconhecido';
      js(`window.erroCidade(${id}, ${JSON.stringify(msg)})`);
    }
  }, [js]);

  const enviarCaixas = useCallback(async () => {
    try {
      const { texto } = await obterCaixas();
      js(`window.receberCaixas(${texto})`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'erro desconhecido';
      js(`window.erroCaixas(${JSON.stringify(msg)})`);
    }
  }, [js]);

  // ===== Localização (GPS) para o botão "minha localização" do mapa =====
  const assinaturasGps = useRef(new Map<number, Location.LocationSubscription>());

  useEffect(() => {
    const assinaturas = assinaturasGps.current;
    return () => {
      assinaturas.forEach((a) => a.remove());
      assinaturas.clear();
    };
  }, []);

  const iniciarGps = useCallback(async (id: number, unico: boolean) => {
    const enviarPosicao = (l: Location.LocationObject) =>
      js(`window.receberPosicao(${id}, ${l.coords.latitude}, ${l.coords.longitude}, ${l.coords.accuracy ?? 20})`);
    const enviarErro = (codigo: number, mensagem: string) =>
      js(`window.erroPosicao(${id}, ${codigo}, ${JSON.stringify(mensagem)})`);

    try {
      const permissao = await Location.requestForegroundPermissionsAsync();
      if (permissao.status !== 'granted') {
        enviarErro(1, 'Permissão de localização negada.');
        return;
      }
      if (unico) {
        enviarPosicao(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
        return;
      }
      const assinatura = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 3 },
        enviarPosicao,
        (motivo) => enviarErro(2, String(motivo)),
      );
      assinaturasGps.current.set(id, assinatura);
    } catch (e) {
      enviarErro(2, e instanceof Error ? e.message : 'GPS indisponível.');
    }
  }, [js]);

  const pararGps = useCallback((id: number) => {
    assinaturasGps.current.get(id)?.remove();
    assinaturasGps.current.delete(id);
  }, []);

  const aoReceber = useCallback((evento: WebViewMessageEvent) => {
    let msg: { tipo?: string; id?: number; mensagem?: string; url?: string; unico?: boolean };
    try {
      msg = JSON.parse(evento.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.tipo === 'pronto') void iniciar();
    else if (msg.tipo === 'carregarCidade' && typeof msg.id === 'number') void enviarCidade(msg.id);
    else if (msg.tipo === 'carregarCaixas') void enviarCaixas();
    else if (msg.tipo === 'geoIniciar' && typeof msg.id === 'number') void iniciarGps(msg.id, !!msg.unico);
    else if (msg.tipo === 'geoParar' && typeof msg.id === 'number') pararGps(msg.id);
    else if (msg.tipo === 'abrirLink' && typeof msg.url === 'string'
      && msg.url.startsWith('https://www.google.com/maps/')) {
      // "Como chegar": abre o Google Maps do celular na coordenada da caixa.
      void Linking.openURL(msg.url).catch(() => js(`window.mostrarAviso('Não foi possível abrir o Google Maps.', 4)`));
    }
    else if (msg.tipo === 'erro') console.warn('Mapa:', msg.mensagem);
  }, [iniciar, enviarCidade, enviarCaixas, iniciarGps, pararGps, js]);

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
          <WebView
            ref={webview}
            originWhitelist={['*']}
            source={{ html: MAPA_HTML }}
            onMessage={aoReceber}
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
            style={{ flex: 1, backgroundColor: '#1d2230' }}
          />
          {(carregando || erro) && (
            <View style={styles.sobreposicao}>
              {carregando && !erro && <ActivityIndicator color="#fff" size="large" />}
              {erro && (
                <View style={styles.cartaoErro}>
                  <Text style={styles.erroTexto}>{erro}</Text>
                  <TouchableOpacity style={styles.botao} onPress={() => void iniciar()}>
                    <Text style={styles.botaoTexto}>Tentar de novo</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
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
  sobreposicao: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(29,34,48,0.6)' },
  cartaoErro: { backgroundColor: '#fff', borderRadius: 14, padding: 18, margin: 24, gap: 12 },
  erroTexto: { color: '#b91c1c', fontSize: 15, lineHeight: 21 },
  botao: { backgroundColor: AZUL, borderRadius: 10, padding: 12, alignItems: 'center' },
  botaoTexto: { color: '#fff', fontWeight: 'bold' },
});
