import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';

import { buscarOrdensServico, type OrdemServico } from '../services/ordensServico';
import { useAlteracoesOrdens } from '../services/tempoReal';
import {
  ordensPertoDoPrazo,
  SELO_PRAZO,
  textoDataEntrega,
  type SituacaoPrazo,
} from '../services/prazoEntrega';
import SeloPrazo from './SeloPrazo';

type Item = { ordem: OrdemServico; situacao: SituacaoPrazo };

// O aviso aparece ao abrir o app e de novo quando o app volta
// depois de ficar 30 minutos ou mais em segundo plano.
const VOLTAR_A_AVISAR_MS = 30 * 60 * 1000;
let avisoJaMostrado = false;

function resumoAviso(itens: Item[]) {
  const conta = (s: SituacaoPrazo) => itens.filter((i) => i.situacao === s).length;
  const partes: string[] = [];
  const atrasadas = conta('atrasada');
  const hoje = conta('hoje');
  const amanha = conta('amanha');
  if (atrasadas) partes.push(`${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}`);
  if (hoje) partes.push(`${hoje} vence${hoje > 1 ? 'm' : ''} hoje`);
  if (amanha) partes.push(`${amanha} vence${amanha > 1 ? 'm' : ''} amanhã`);
  return partes.join(', ');
}

function LinhaOrdem({ item, aoAbrir }: { item: Item; aoAbrir: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.linha, { borderLeftColor: SELO_PRAZO[item.situacao].borda }]}
      onPress={aoAbrir}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      <View style={styles.linhaTexto}>
        <Text style={styles.linhaTitulo} numberOfLines={1}>
          OS #{item.ordem.id} — {item.ordem.titulo}
        </Text>
        <Text style={styles.linhaLocal} numberOfLines={1}>{item.ordem.localServico}</Text>
        <SeloPrazo situacao={item.situacao} data={textoDataEntrega(item.ordem)} />
      </View>
      <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
    </TouchableOpacity>
  );
}

// Na Visão geral: lista das O.S. em aberto que vencem amanhã, hoje ou
// estão atrasadas, e o aviso (janela) toda vez que o app é aberto.
export default function PrazoEntrega() {
  const [itens, setItens] = useState<Item[]>([]);
  const [aviso, setAviso] = useState(false);
  const foiParaSegundoPlano = useRef<number | null>(null);
  const avisarAoCarregar = useRef(!avisoJaMostrado);

  const carregar = useCallback(async () => {
    try {
      const lista = ordensPertoDoPrazo(await buscarOrdensServico(false));
      setItens(lista);
      if (avisarAoCarregar.current) {
        avisarAoCarregar.current = false;
        avisoJaMostrado = true;
        if (lista.length > 0) setAviso(true);
      }
    } catch {
      // Sem internet ou API fora: o painel já mostra o erro do resumo.
    }
  }, []);

  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));
  useAlteracoesOrdens(() => { void carregar(); });

  // Voltou ao app depois de um tempo: avisa de novo (o dia pode ter virado).
  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') {
        foiParaSegundoPlano.current = Date.now();
      } else if (estado === 'active' && foiParaSegundoPlano.current !== null) {
        const tempo = Date.now() - foiParaSegundoPlano.current;
        foiParaSegundoPlano.current = null;
        if (tempo >= VOLTAR_A_AVISAR_MS) {
          avisarAoCarregar.current = true;
          void carregar();
        }
      }
    });
    return () => assinatura.remove();
  }, [carregar]);

  function abrir(id: number) {
    setAviso(false);
    router.push({ pathname: '/ordem-detalhes', params: { id: String(id) } });
  }

  if (itens.length === 0) return null;

  return (
    <>
      <View style={styles.cartao}>
        <View style={styles.cartaoTopo}>
          <Ionicons name="calendar-outline" size={20} color="#92400e" />
          <Text style={styles.cartaoTitulo}>Prazo de entrega</Text>
        </View>
        <Text style={styles.cartaoSubtitulo}>{resumoAviso(itens)}</Text>
        {itens.map((item) => (
          <LinhaOrdem key={item.ordem.id} item={item} aoAbrir={() => abrir(item.ordem.id)} />
        ))}
      </View>

      <Modal visible={aviso} transparent animationType="fade" onRequestClose={() => setAviso(false)}>
        <Pressable style={styles.fundo} onPress={() => setAviso(false)}>
          <Pressable style={styles.janela} onPress={() => undefined}>
            <View style={styles.janelaIcone}>
              <Ionicons name="alarm-outline" size={30} color="#b45309" />
            </View>
            <Text style={styles.janelaTitulo}>O.S. perto do prazo</Text>
            <Text style={styles.janelaSubtitulo}>
              {resumoAviso(itens)}. Lembre de fazer antes da data de entrega.
            </Text>
            <ScrollView style={styles.janelaLista}>
              {itens.map((item) => (
                <LinhaOrdem key={item.ordem.id} item={item} aoAbrir={() => abrir(item.ordem.id)} />
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.botao} onPress={() => setAviso(false)} activeOpacity={0.8}>
              <Text style={styles.botaoTexto}>Entendi</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: '#fffbeb',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 14,
    marginBottom: 24,
    gap: 8,
  },
  cartaoTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cartaoTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#78350f',
  },
  cartaoSubtitulo: {
    color: '#92400e',
    fontSize: 13,
    marginBottom: 2,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 5,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
    marginTop: 6,
  },
  linhaTexto: {
    flex: 1,
    gap: 4,
  },
  linhaTitulo: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  linhaLocal: {
    fontSize: 12,
    color: '#64748b',
  },
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 22,
  },
  janela: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    maxHeight: '85%',
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  janelaIcone: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  janelaTitulo: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#0f172a',
    textAlign: 'center',
  },
  janelaSubtitulo: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 8,
  },
  janelaLista: {
    flexGrow: 0,
  },
  botao: {
    backgroundColor: '#0d47a1',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 14,
  },
  botaoTexto: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});
