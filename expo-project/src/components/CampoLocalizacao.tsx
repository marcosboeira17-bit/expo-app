import React, { useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { obterLocalizacaoAtual, textoCoordenadas, urlVerNoGoogleMaps, type PontoGps } from '../services/localizacao';

const AZUL = '#0d47a1';

// Campo opcional da criação da O.S.: o técnico toca no botão no local
// do serviço e o app guarda latitude/longitude do GPS do celular.
export default function CampoLocalizacao({ valor, onChange, desabilitado = false }: {
  valor: PontoGps | null;
  onChange: (ponto: PontoGps | null) => void;
  desabilitado?: boolean;
}) {
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function pegar() {
    if (buscando || desabilitado) return;
    setBuscando(true);
    setErro(null);
    try {
      onChange(await obterLocalizacaoAtual());
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível pegar a localização.');
    } finally {
      setBuscando(false);
    }
  }

  return (
    <View style={styles.caixa}>
      {valor ? (
        <View style={styles.salva}>
          <Ionicons name="checkmark-circle" size={22} color="#16a34a" />
          <View style={{ flex: 1 }}>
            <Text style={styles.salvaTitulo}>Localização pronta para salvar</Text>
            <Text style={styles.salvaTexto}>
              {textoCoordenadas(valor.latitude, valor.longitude)}
              {valor.precisao != null ? `  (precisão de ${valor.precisao} m)` : ''}
            </Text>
            {valor.precisao != null && valor.precisao > 100 && (
              <Text style={styles.alerta}>Precisão baixa. Se puder, vá para céu aberto e toque em &quot;Pegar de novo&quot;.</Text>
            )}
          </View>
        </View>
      ) : (
        <Text style={styles.ajuda}>
          Opcional. No local do serviço, com o GPS ligado, toque no botão para salvar o ponto exato na O.S.
          Depois qualquer pessoa vê no detalhe e pode abrir o &quot;Como chegar&quot;.
        </Text>
      )}

      <View style={styles.botoes}>
        <TouchableOpacity
          style={[styles.botao, (buscando || desabilitado) && styles.desabilitado]}
          onPress={pegar}
          disabled={buscando || desabilitado}
          accessibilityLabel="Usar minha localização atual"
        >
          {buscando ? <ActivityIndicator color="#fff" /> : <Ionicons name="locate" size={18} color="#fff" />}
          <Text style={styles.botaoTexto}>
            {buscando ? 'Procurando...' : valor ? 'Pegar de novo' : 'Usar minha localização'}
          </Text>
        </TouchableOpacity>
        {valor && (
          <>
            <TouchableOpacity
              style={styles.botaoSecundario}
              onPress={() => void Linking.openURL(urlVerNoGoogleMaps(valor.latitude, valor.longitude))}
              disabled={desabilitado}
            >
              <Ionicons name="map-outline" size={18} color={AZUL} />
              <Text style={styles.botaoSecundarioTexto}>Conferir</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.botaoRemover} onPress={() => onChange(null)} disabled={desabilitado}>
              <Ionicons name="close-circle-outline" size={18} color="#dc2626" />
              <Text style={styles.botaoRemoverTexto}>Remover</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
      {erro && <Text style={styles.erro}>{erro}</Text>}
      {Platform.OS === 'web' && !valor && (
        <Text style={styles.ajuda}>No navegador, a localização só funciona em endereço https.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { gap: 10 },
  ajuda: { color: '#64748b', fontSize: 13, lineHeight: 19 },
  salva: { flexDirection: 'row', gap: 10, backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0', borderRadius: 10, padding: 12 },
  salvaTitulo: { color: '#166534', fontWeight: 'bold', fontSize: 14 },
  salvaTexto: { color: '#334155', fontSize: 13, marginTop: 3 },
  alerta: { color: '#b45309', fontSize: 12, marginTop: 5 },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  botao: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: AZUL, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 8 },
  botaoTexto: { color: '#fff', fontWeight: '600' },
  desabilitado: { opacity: 0.6 },
  botaoSecundario: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#bfdbfe', backgroundColor: '#eff6ff', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8 },
  botaoSecundarioTexto: { color: AZUL, fontWeight: '600' },
  botaoRemover: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 8 },
  botaoRemoverTexto: { color: '#dc2626', fontWeight: '600' },
  erro: { color: '#dc2626', fontSize: 13 },
});
