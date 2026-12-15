import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import MapaWebView, { type Localizado } from './MapaWebView';
import { chaveBusca } from '../services/redesCaixas';
import type { PontoGps } from '../services/localizacao';

// ==========================================
// MAPINHA DA NOVA O.S.
// ==========================================
// Abre na posição atual do técnico (GPS) com as caixas em volta,
// para ele saber em qual rede/caixa está abrindo a O.S.
// Tocar numa caixa do mapa (ou da lista das mais perto) preenche Rede e Caixa.

const AZUL = '#0d47a1';

function distanciaTexto(m: number) {
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

export default function MapinhaNovaOrdem({ caixa, onEscolherCaixa, localizacao, onUsarLocalizacao, desabilitado = false }: {
  caixa: string;
  onEscolherCaixa: (nome: string) => void;
  localizacao: PontoGps | null;
  onUsarLocalizacao: (ponto: PontoGps) => void;
  desabilitado?: boolean;
}) {
  const [grande, setGrande] = useState(false);
  const [posicao, setPosicao] = useState<Localizado | null>(null);

  if (Platform.OS === 'web') return null;

  const escolher = (nome: string) => { if (!desabilitado) onEscolherCaixa(nome); };

  return (
    <View>
      <Text style={styles.ajuda}>
        O mapa abre onde você está. Toque numa caixa e em &quot;Usar esta caixa na O.S.&quot; para preencher a rede e a caixa.
      </Text>
      <View style={[styles.moldura, { height: grande ? 460 : 260 }]}>
        <MapaWebView
          dentroDeRolagem
          extras={{ compacto: true, semFiltros: true, escolherCaixa: true, iniciarNaLocalizacao: true }}
          aoLocalizar={setPosicao}
          aoEscolherCaixa={escolher}
        />
      </View>
      <TouchableOpacity style={styles.ampliar} onPress={() => setGrande(g => !g)}>
        <Ionicons name={grande ? 'contract-outline' : 'expand-outline'} size={16} color={AZUL} />
        <Text style={styles.ampliarTexto}>{grande ? 'Diminuir o mapa' : 'Aumentar o mapa'}</Text>
      </TouchableOpacity>

      {!posicao ? (
        <Text style={styles.status}>Procurando sua localização... (GPS ligado e permissão liberada)</Text>
      ) : (
        <View style={styles.lista}>
          <Text style={styles.listaTitulo}>Caixas mais perto de você</Text>
          {posicao.perto.length === 0 && (
            <Text style={styles.status}>Nenhuma caixa do mapa a menos de 600 m daqui.</Text>
          )}
          {posicao.perto.map(c => {
            const escolhida = chaveBusca(c.nome) === chaveBusca(caixa);
            return (
              <TouchableOpacity
                key={c.nome}
                style={[styles.item, escolhida && styles.itemEscolhido]}
                onPress={() => escolher(c.nome)}
                disabled={desabilitado}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemNome}>{c.nome}</Text>
                  <Text style={styles.itemDetalhe}>
                    {[c.naoInstalada ? `${c.tipo} não instalada` : c.tipo, distanciaTexto(c.distancia)].join(' · ')}
                  </Text>
                </View>
                {escolhida
                  ? <Ionicons name="checkmark-circle" size={22} color="#15803d" />
                  : <Text style={styles.usar}>Usar</Text>}
              </TouchableOpacity>
            );
          })}
          {!localizacao && (
            <TouchableOpacity
              style={styles.botaoLocal}
              disabled={desabilitado}
              onPress={() => onUsarLocalizacao({
                latitude: posicao.lat,
                longitude: posicao.lon,
                precisao: posicao.precisao || null,
              })}
            >
              <Ionicons name="location" size={16} color={AZUL} />
              <Text style={styles.botaoLocalTexto}>Salvar esta posição como localização da O.S.</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ajuda: { color: '#64748b', fontSize: 12, marginBottom: 8, lineHeight: 17 },
  moldura: { borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#1d2230' },
  ampliar: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', paddingVertical: 8 },
  ampliarTexto: { color: AZUL, fontSize: 13, fontWeight: '600' },
  status: { color: '#64748b', fontSize: 13 },
  lista: { gap: 6 },
  listaTitulo: { color: '#334155', fontSize: 13, fontWeight: '600' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#f8fafc' },
  itemEscolhido: { borderColor: '#86efac', backgroundColor: '#f0fdf4' },
  itemNome: { color: '#1e293b', fontSize: 14, fontWeight: '600' },
  itemDetalhe: { color: '#64748b', fontSize: 12, marginTop: 2 },
  usar: { color: AZUL, fontWeight: 'bold', fontSize: 14 },
  botaoLocal: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  botaoLocalTexto: { color: AZUL, fontSize: 13, fontWeight: '600' },
});
