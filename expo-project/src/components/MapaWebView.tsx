import React, { useCallback, useEffect, useRef, useState } from 'react';
import { mensagemErro } from '../services/filaOrdens';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as Location from 'expo-location';

import { MAPA_HTML } from '../mapa/mapaHtml.generated';
import type { ColegaTecnico } from '../services/localizacaoTecnicos';
import { listarCidades, obterCaixas, obterRuasCidade, type CidadeMapa } from '../services/mapa';

// ==========================================
// MAPA DE RUAS E CAIXAS (WebView)
// ==========================================
// Usado na tela Mapa (tela cheia) e no mapinha da Nova O.S.
// A página do mapa (mapa-web/pagina.html) conversa com o app por mensagens:
// ela pede ruas, caixas e GPS; o app responde com injectJavaScript.

export type PontoMapa = { lat: number; lon: number; titulo: string; linhas: string[] };

export type CaixaPerto = { nome: string; tipo: string; naoInstalada: boolean; distancia: number };

export type Localizado = { lat: number; lon: number; precisao: number; perto: CaixaPerto[] };

export type OpcoesExtrasMapa = {
  // Mapa pequeno: cartão menor, que rola dentro do mapa.
  compacto?: boolean;
  // Esconde os botões de filtro (CTO, CEO...): fica só a pesquisa.
  semFiltros?: boolean;
  // Sem filtros e sem pesquisa: só o mapa e os botões ao lado.
  semTopo?: boolean;
  // Mostra "Usar esta caixa na O.S." no cartão da caixa.
  escolherCaixa?: boolean;
  // Abre já na posição do aparelho (GPS) em vez da cidade inteira.
  iniciarNaLocalizacao?: boolean;
  // Botão e bolinhas dos colegas técnicos (só técnicos, tela Mapa).
  mostrarColegas?: boolean;
  // Mapinha das reservas de cabo: tocar no mapa marca uma reserva.
  marcarReserva?: boolean;
};

// Reserva de cabo desenhada no mapa (solicitada = anel laranja, colocada = verde).
export type ReservaMapa = { chave: string | number; numero: number; lat: number; lon: number; tipo: 'solicitada' | 'colocada'; anotacao?: string | null };

export default function MapaWebView({
  ponto = null,
  extras,
  colegas,
  aoLocalizar,
  aoEscolherCaixa,
  reservas,
  reservaSelecionada = null,
  rede,
  aoMarcarReserva,
  dentroDeRolagem = false,
  style,
}: {
  // Reservas de cabo para desenhar; rede: o mapa vai até as caixas dela.
  reservas?: ReservaMapa[];
  reservaSelecionada?: string | number | null;
  rede?: string;
  aoMarcarReserva?: (lat: number, lon: number) => void;
  ponto?: PontoMapa | null;
  extras?: OpcoesExtrasMapa;
  // Posições dos colegas técnicos; mandadas ao mapa sempre que mudam.
  colegas?: ColegaTecnico[];
  aoLocalizar?: (dados: Localizado) => void;
  aoEscolherCaixa?: (nome: string) => void;
  // true quando o mapa fica dentro de um ScrollView (Android: o mapa recebe o arrasto).
  dentroDeRolagem?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const pontoJson = JSON.stringify(ponto);
  const extrasJson = JSON.stringify(extras ?? {});
  const webview = useRef<WebView>(null);
  const cidades = useRef<CidadeMapa[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Callbacks mais recentes sem reiniciar o mapa a cada render da tela.
  const callbacks = useRef({ aoLocalizar, aoEscolherCaixa, aoMarcarReserva });
  callbacks.current = { aoLocalizar, aoEscolherCaixa, aoMarcarReserva };

  const js = useCallback((codigo: string) => {
    webview.current?.injectJavaScript(`${codigo};true;`);
  }, []);

  // Colegas: guarda a lista mais recente e manda ao mapa quando ele estiver pronto.
  const colegasJson = JSON.stringify(colegas ?? null);
  const mapaIniciado = useRef(false);
  const colegasAtuais = useRef('null');
  useEffect(() => {
    colegasAtuais.current = colegasJson;
    if (mapaIniciado.current && colegasJson !== 'null') js(`window.receberColegas(${colegasJson})`);
  }, [colegasJson, js]);

  // Reservas: manda ao mapa sempre que mudam (e quando ele fica pronto).
  const reservasJson = reservas ? JSON.stringify(reservas) : null;
  const reservasAtuais = useRef<string | null>(null);
  const extrasReserva = useRef({ selecionada: reservaSelecionada, rede: rede ?? '' });
  const enviarReservas = useCallback(() => {
    if (!mapaIniciado.current || reservasAtuais.current === null) return;
    js(`window.receberReservas(${reservasAtuais.current}, ${JSON.stringify(extrasReserva.current.selecionada)}, ${JSON.stringify(extrasReserva.current.rede)})`);
  }, [js]);
  useEffect(() => {
    reservasAtuais.current = reservasJson;
    extrasReserva.current = { selecionada: reservaSelecionada, rede: rede ?? '' };
    enviarReservas();
  }, [reservasJson, reservaSelecionada, rede, enviarReservas]);
  useEffect(() => {
    if (mapaIniciado.current && rede) js(`window.enquadrarRede(${JSON.stringify(rede)})`);
  }, [rede, js]);

  const iniciar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await listarCidades();
      cidades.current = lista.cidades;
      const aviso = lista.offline ? 'Sem internet: mostrando o mapa salvo no celular.' : '';
      js(`window.iniciarMapa(${JSON.stringify(lista.cidades)}, ${JSON.stringify(aviso)}, ${pontoJson}, ${extrasJson})`);
      mapaIniciado.current = true;
      if (colegasAtuais.current !== 'null') js(`window.receberColegas(${colegasAtuais.current})`);
      enviarReservas();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível abrir o mapa.'));
    } finally {
      setCarregando(false);
    }
  }, [js, pontoJson, extrasJson, enviarReservas]);

  const enviarCidade = useCallback(async (id: number) => {
    const cidade = cidades.current.find((c) => c.id === id);
    if (!cidade) return;
    try {
      const { texto, antigo } = await obterRuasCidade(cidade);
      js(`window.receberCidade(${id}, ${texto})`);
      if (antigo) js(`window.mostrarAviso(${JSON.stringify('Sem internet: mapa salvo pode estar desatualizado.')}, 6)`);
    } catch (e) {
      const msg = mensagemErro(e, 'erro desconhecido');
      js(`window.erroCidade(${id}, ${JSON.stringify(msg)})`);
    }
  }, [js]);

  const enviarCaixas = useCallback(async () => {
    try {
      const { texto } = await obterCaixas();
      js(`window.receberCaixas(${texto})`);
    } catch (e) {
      const msg = mensagemErro(e, 'erro desconhecido');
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
    let msg: {
      tipo?: string; id?: number; mensagem?: string; url?: string; unico?: boolean; nome?: string;
      lat?: number; lon?: number; precisao?: number; perto?: CaixaPerto[];
    };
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
    else if (msg.tipo === 'escolherCaixa' && typeof msg.nome === 'string') callbacks.current.aoEscolherCaixa?.(msg.nome);
    else if (msg.tipo === 'marcarReserva' && typeof msg.lat === 'number' && typeof msg.lon === 'number') {
      callbacks.current.aoMarcarReserva?.(msg.lat, msg.lon);
    }
    else if (msg.tipo === 'localizado' && typeof msg.lat === 'number' && typeof msg.lon === 'number') {
      callbacks.current.aoLocalizar?.({ lat: msg.lat, lon: msg.lon, precisao: msg.precisao ?? 0, perto: msg.perto ?? [] });
    }
    else if (msg.tipo === 'abrirLink' && typeof msg.url === 'string'
      && msg.url.startsWith('https://www.google.com/maps/')) {
      // "Como chegar": abre o Google Maps do celular na coordenada da caixa.
      void Linking.openURL(msg.url).catch(() => js(`window.mostrarAviso('Não foi possível abrir o Google Maps.', 4)`));
    }
    else if (msg.tipo === 'erro') console.warn('Mapa:', msg.mensagem);
  }, [iniciar, enviarCidade, enviarCaixas, iniciarGps, pararGps, js]);

  return (
    <View style={[{ flex: 1 }, style]}>
      <WebView
        ref={webview}
        originWhitelist={['*']}
        source={{ html: MAPA_HTML }}
        onMessage={aoReceber}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        nestedScrollEnabled={dentroDeRolagem}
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
  );
}

const styles = StyleSheet.create({
  sobreposicao: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(29,34,48,0.6)' },
  cartaoErro: { backgroundColor: '#fff', borderRadius: 14, padding: 18, margin: 24, gap: 12 },
  erroTexto: { color: '#b91c1c', fontSize: 15, lineHeight: 21 },
  botao: { backgroundColor: '#0d47a1', borderRadius: 10, padding: 12, alignItems: 'center' },
  botaoTexto: { color: '#fff', fontWeight: 'bold' },
});
