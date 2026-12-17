import React, { useState } from 'react';
import { mensagemErro } from '../services/filaOrdens';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { salvarLocalizacaoOrdem, type OrdemServico } from '../services/ordensServico';
import MapaWebView from './MapaWebView';
import { obterLocalizacaoAtual, textoCoordenadas, urlComoChegar } from '../services/localizacao';

const AZUL = '#0d47a1';

type Props = {
  ordem: OrdemServico;
  formatarData: (data: string | null) => string;
  onAtualizada: (dados: Partial<OrdemServico>) => void;
};

// Cartão "Localização no mapa" do detalhe da O.S.: todos veem o ponto salvo,
// com "Como chegar" (Google Maps) e "Ver no mapa" (mapa do app).
// Quem pode editar a O.S. também pode salvar a localização atual do celular.
export default function LocalizacaoOrdem({ ordem, formatarData, onAtualizada }: Props) {
  const [salvando, setSalvando] = useState(false);
  const [confirmarTroca, setConfirmarTroca] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null);

  const lat = ordem.latitude;
  const lon = ordem.longitude;
  const tem = typeof lat === 'number' && typeof lon === 'number';

  async function abrir(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      setMensagem({ texto: 'Não foi possível abrir o Google Maps.', erro: true });
    }
  }

  async function salvarAqui() {
    if (salvando) return;
    if (tem && !confirmarTroca) {
      setConfirmarTroca(true);
      return;
    }
    setConfirmarTroca(false);
    setSalvando(true);
    setMensagem(null);
    try {
      const ponto = await obterLocalizacaoAtual();
      const r = await salvarLocalizacaoOrdem(ordem.id, {
        latitude: ponto.latitude,
        longitude: ponto.longitude,
        precisaoLocalizacao: ponto.precisao,
      });
      onAtualizada({
        latitude: r.latitude,
        longitude: r.longitude,
        precisaoLocalizacao: r.precisaoLocalizacao,
        dataLocalizacao: r.dataLocalizacao,
      });
      const ruim = ponto.precisao != null && ponto.precisao > 100
        ? ' A precisão ficou baixa; se puder, salve de novo em céu aberto.' : '';
      setMensagem({ texto: r.mensagem + ruim, erro: false });
    } catch (e) {
      setMensagem({ texto: mensagemErro(e, 'Não foi possível salvar a localização.'), erro: true });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.secao}>Localização no mapa</Text>

      {tem ? (
        <>
          {Platform.OS !== 'web' && (
            // Mapinha com o ponto da O.S. e as caixas em volta (toque no alfinete para "Como chegar").
            <View style={styles.mapinha}>
              <MapaWebView
                key={`${lat},${lon}`}
                dentroDeRolagem
                extras={{ compacto: true, semTopo: true }}
                ponto={{ lat, lon, titulo: `O.S. #${ordem.id} - ${ordem.titulo}`, linhas: ordem.localServico ? [`Local: ${ordem.localServico}`] : [] }}
              />
            </View>
          )}
          <Text style={styles.label}>Coordenadas</Text>
          <Text style={styles.valor}>
            {textoCoordenadas(lat, lon)}
            {ordem.precisaoLocalizacao != null ? `  (precisão de ${ordem.precisaoLocalizacao} m)` : ''}
          </Text>
          {!!ordem.dataLocalizacao && (
            <Text style={styles.data}>Salva em {formatarData(ordem.dataLocalizacao)}</Text>
          )}
          <View style={styles.botoes}>
            <TouchableOpacity style={styles.botao} onPress={() => void abrir(urlComoChegar(lat, lon))}>
              <Ionicons name="navigate" size={18} color="#fff" />
              <Text style={styles.botaoTexto}>Como chegar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.botaoSecundario}
              onPress={() => router.push({
                pathname: '/mapa',
                params: { lat: String(lat), lon: String(lon), titulo: `O.S. #${ordem.id} - ${ordem.titulo}`, local: ordem.localServico ?? '' },
              })}
            >
              <Ionicons name="map-outline" size={18} color={AZUL} />
              <Text style={styles.botaoSecundarioTexto}>Ver no mapa</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <Text style={styles.vazio}>Nenhuma localização salva nesta O.S.</Text>
      )}

      {ordem.podeAlterarLocalizacao && (
        <View style={{ marginTop: 14 }}>
          {confirmarTroca && (
            <Text style={styles.confirmar}>
              Trocar o ponto salvo pela sua localização atual? Toque de novo para confirmar.
            </Text>
          )}
          <TouchableOpacity
            style={[styles.botaoGps, salvando && { opacity: 0.6 }]}
            onPress={() => void salvarAqui()}
            disabled={salvando}
          >
            {salvando ? <ActivityIndicator color={AZUL} /> : <Ionicons name="locate" size={18} color={AZUL} />}
            <Text style={styles.botaoGpsTexto}>
              {salvando ? 'Pegando localização...' : confirmarTroca ? 'Sim, trocar pela minha localização'
                : tem ? 'Atualizar com minha localização' : 'Salvar minha localização atual'}
            </Text>
          </TouchableOpacity>
          {confirmarTroca && (
            <TouchableOpacity onPress={() => setConfirmarTroca(false)} style={{ padding: 8, alignItems: 'center' }}>
              <Text style={{ color: '#64748b', fontWeight: '600' }}>Cancelar</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {mensagem && (
        <Text style={[styles.mensagem, { color: mensagem.erro ? '#dc2626' : '#15803d' }]}>{mensagem.texto}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mapinha: { height: 240, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 14, backgroundColor: '#1d2230' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  secao: { fontSize: 17, fontWeight: 'bold', color: AZUL, marginBottom: 18 },
  label: { fontSize: 12, color: '#64748b', marginBottom: 5 },
  valor: { fontSize: 15, color: '#0f172a', lineHeight: 22 },
  data: { fontSize: 12, color: '#64748b', marginTop: 4 },
  vazio: { fontSize: 14, color: '#64748b' },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  botao: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: AZUL, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10 },
  botaoTexto: { color: '#fff', fontWeight: 'bold' },
  botaoSecundario: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#bfdbfe', backgroundColor: '#eff6ff', paddingVertical: 11, paddingHorizontal: 16, borderRadius: 10 },
  botaoSecundarioTexto: { color: AZUL, fontWeight: 'bold' },
  botaoGps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: '#93c5fd', backgroundColor: '#f8fbff', padding: 13, borderRadius: 10 },
  botaoGpsTexto: { color: AZUL, fontWeight: '600' },
  confirmar: { color: '#b45309', fontSize: 13, marginBottom: 8 },
  mensagem: { fontSize: 13, marginTop: 10 },
});
