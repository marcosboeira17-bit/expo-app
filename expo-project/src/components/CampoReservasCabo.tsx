import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MapaWebView, { type ReservaMapa } from './MapaWebView';

// ==========================================
// RESERVAS DE CABO NO MAPINHA (OPCIONAL)
// ==========================================
// "solicitar": quem abre a O.S. toca no mapa onde quer reserva.
// "colocar":   o técnico toca onde deixou a reserva (no fechamento).
// "ver":       só mostra.
// Solicitada = anel laranja tracejado; colocada = bolinha verde.
// As duas aparecem juntas: dá para ver se a reserva ficou em outro lugar.

export type PontoReserva = { latitude: number; longitude: number; anotacao: string };
export type ReservaSalva = {
  id: number; tipo: 'solicitada' | 'colocada'; latitude: number; longitude: number;
  anotacao?: string | null; usuarioNome?: string | null;
};

const MAXIMO = 30;

export default function CampoReservasCabo({ modo, rede, fixas = [], pontos = [], onChange, desabilitado = false }: {
  modo: 'solicitar' | 'colocar' | 'ver';
  rede?: string;
  // Reservas já salvas que esta tela não edita (ex.: as solicitadas, no fechamento).
  fixas?: ReservaSalva[];
  pontos?: PontoReserva[];
  onChange?: (pontos: PontoReserva[]) => void;
  desabilitado?: boolean;
}) {
  const editavel = modo !== 'ver' && !desabilitado;
  const tipoEditavel = modo === 'colocar' ? 'colocada' : 'solicitada';
  const [selecionada, setSelecionada] = useState<number | null>(null);

  const contagem = { solicitada: 0, colocada: 0 };
  const fixasNumeradas = fixas.map(f => ({ ...f, numero: ++contagem[f.tipo] }));
  const reservas: ReservaMapa[] = [
    ...fixasNumeradas.map(f => ({ chave: `f${f.id}`, numero: f.numero, lat: f.latitude, lon: f.longitude, tipo: f.tipo, anotacao: f.anotacao })),
    ...pontos.map((p, i) => ({ chave: i, numero: i + 1, lat: p.latitude, lon: p.longitude, tipo: tipoEditavel, anotacao: p.anotacao } as ReservaMapa)),
  ];

  function marcar(lat: number, lon: number) {
    if (!editavel || !onChange || pontos.length >= MAXIMO) return;
    onChange([...pontos, { latitude: lat, longitude: lon, anotacao: '' }]);
    setSelecionada(pontos.length);
  }

  const semMapa = Platform.OS === 'web';

  return (
    <View>
      {modo !== 'ver' && (
        <Text style={styles.ajuda}>
          {modo === 'colocar'
            ? 'Opcional. Toque no mapa onde você deixou reserva de cabo e escreva uma anotação embaixo.'
            : 'Opcional. Toque no mapa onde precisa deixar reserva de cabo e escreva uma anotação embaixo. O técnico vê os pontos pedidos.'}
        </Text>
      )}
      <View style={styles.legenda}>
        <View style={styles.legendaItem}><View style={[styles.icone, styles.solicitada]} /><Text style={styles.legendaTexto}>Solicitada</Text></View>
        <View style={styles.legendaItem}><View style={[styles.icone, styles.colocada]} /><Text style={styles.legendaTexto}>Colocada pelo técnico</Text></View>
      </View>

      {semMapa ? (
        <Text style={styles.ajuda}>O mapa das reservas aparece no aplicativo do celular.</Text>
      ) : (
        <View style={styles.mapa}>
          <MapaWebView
            extras={{ compacto: true, semFiltros: true, marcarReserva: editavel }}
            reservas={reservas}
            reservaSelecionada={selecionada}
            rede={rede}
            aoMarcarReserva={marcar}
            dentroDeRolagem
          />
        </View>
      )}

      {fixasNumeradas.map(f => (
        <View key={`f${f.id}`} style={styles.linha}>
          <View style={[styles.numero, f.tipo === 'colocada' ? styles.colocada : styles.solicitada]}>
            <Text style={[styles.numeroTexto, f.tipo === 'solicitada' && styles.numeroTextoSolicitada]}>{f.numero}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fixaTitulo}>
              {f.tipo === 'colocada' ? 'Colocada' : 'Solicitada'}{f.usuarioNome ? ` por ${f.usuarioNome}` : ''}
            </Text>
            <Text style={styles.fixaTexto}>{f.anotacao?.trim() || 'Sem anotação.'}</Text>
          </View>
        </View>
      ))}

      {pontos.map((p, i) => (
        <View key={i} style={styles.linha}>
          <View style={[styles.numero, tipoEditavel === 'colocada' ? styles.colocada : styles.solicitada]}>
            <Text style={[styles.numeroTexto, tipoEditavel === 'solicitada' && styles.numeroTextoSolicitada]}>{i + 1}</Text>
          </View>
          <TextInput
            style={[styles.input, selecionada === i && styles.inputSelecionado]}
            value={p.anotacao}
            onChangeText={t => onChange?.(pontos.map((x, j) => j === i ? { ...x, anotacao: t } : x))}
            onFocus={() => setSelecionada(i)}
            placeholder={`Anotação da reserva ${i + 1} (opcional)`}
            placeholderTextColor="#94a3b8"
            maxLength={300}
            multiline
            editable={editavel}
          />
          {editavel && (
            <TouchableOpacity
              onPress={() => { onChange?.(pontos.filter((_, j) => j !== i)); setSelecionada(null); }}
              hitSlop={8}
              accessibilityLabel={`Remover reserva ${i + 1}`}
              style={styles.remover}
            >
              <Ionicons name="trash-outline" size={20} color="#dc2626" />
            </TouchableOpacity>
          )}
        </View>
      ))}
      {editavel && pontos.length === 0 && fixas.length === 0 && !semMapa && (
        <Text style={styles.vazio}>Nenhuma reserva marcada.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ajuda: { color: '#64748b', fontSize: 12, marginBottom: 8, lineHeight: 17 },
  legenda: { flexDirection: 'row', gap: 16, marginBottom: 8, flexWrap: 'wrap' },
  legendaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendaTexto: { color: '#475569', fontSize: 12 },
  icone: { width: 16, height: 16, borderRadius: 8 },
  solicitada: { borderWidth: 2, borderStyle: 'dashed', borderColor: '#ff9800', backgroundColor: '#fff4e5' },
  colocada: { backgroundColor: '#16a34a', borderWidth: 2, borderColor: '#16a34a' },
  mapa: { height: 300, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 8 },
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  numero: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  numeroTexto: { color: '#fff', fontWeight: '700', fontSize: 12 },
  numeroTextoSolicitada: { color: '#c26a00' },
  fixaTitulo: { color: '#334155', fontWeight: '600', fontSize: 13 },
  fixaTexto: { color: '#475569', fontSize: 13, marginTop: 2 },
  input: { flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minHeight: 40, fontSize: 14, color: '#0f172a', backgroundColor: '#fff' },
  inputSelecionado: { borderColor: '#0d47a1' },
  remover: { padding: 6, marginTop: 4 },
  vazio: { color: '#94a3b8', fontSize: 12, textAlign: 'center', paddingVertical: 4 },
});
