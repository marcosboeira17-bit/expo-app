import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Image,
  LayoutAnimation,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Guia de consulta para o técnico no dia a dia.
// Conteúdo fixo: funciona sem internet e não usa a API.

const AZUL = '#0d47a1';
const AZUL_ESCURO = '#0a1f4d';
const LARANJA = '#c2410c';
type Icone = React.ComponentProps<typeof Ionicons>['name'];

const CORES_FIBRAS: { nome: string; cor: string }[] = [
  { nome: 'Verde', cor: '#16a34a' },
  { nome: 'Amarelo', cor: '#facc15' },
  { nome: 'Branco', cor: '#ffffff' },
  { nome: 'Azul', cor: '#2563eb' },
  { nome: 'Vermelho', cor: '#dc2626' },
  { nome: 'Violeta', cor: '#7c3aed' },
  { nome: 'Marrom', cor: '#7c4a1e' },
  { nome: 'Rosa', cor: '#f472b6' },
  { nome: 'Preto', cor: '#111827' },
  { nome: 'Cinza', cor: '#9ca3af' },
  { nome: 'Laranja', cor: '#f97316' },
  { nome: 'Aqua', cor: '#2dd4bf' },
];

const PERDAS_SPLITTER: { tipo: string; saidas: string; perda: string }[] = [
  { tipo: '1/2', saidas: '2 saídas', perda: '3,7 dB' },
  { tipo: '1/4', saidas: '4 saídas', perda: '7,3 dB' },
  { tipo: '1/8', saidas: '8 saídas', perda: '10,5 dB' },
  { tipo: '1/16', saidas: '16 saídas', perda: '13,7 dB' },
];

function Secao({ icone, titulo, aberta, onAlternar, children }: {
  icone: Icone; titulo: string; aberta: boolean; onAlternar: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <TouchableOpacity style={styles.cabecalhoSecao} onPress={onAlternar}
        activeOpacity={0.7} accessibilityRole="button"
        accessibilityState={{ expanded: aberta }}>
        <View style={styles.iconeSecao}>
          <Ionicons name={icone} size={22} color={AZUL} />
        </View>
        <Text style={styles.tituloSecao}>{titulo}</Text>
        <Ionicons name={aberta ? 'chevron-up' : 'chevron-down'} size={22} color="#94a3b8" />
      </TouchableOpacity>
      {aberta && <View style={styles.corpoSecao}>{children}</View>}
    </View>
  );
}

// Desenho em neon sobre fundo azul-marinho. No celular ele fica maior que a
// tela para os textos ficarem legíveis, e o técnico arrasta para o lado.
const LARGURA_MINIMA_DESENHO = 760;

function Desenho({ fonte, descricao, proporcao = 648 / 2400 }: {
  fonte: number; descricao: string; proporcao?: number;
}) {
  const [largura, setLargura] = useState(0);
  const larguraDesenho = Math.max(largura, LARGURA_MINIMA_DESENHO);
  const rola = largura > 0 && largura < LARGURA_MINIMA_DESENHO;
  return (
    <View>
      <View style={styles.quadroDesenho}
        onLayout={e => setLargura(e.nativeEvent.layout.width - 16)}>
        {largura > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={rola} scrollEnabled={rola}>
            <Image source={fonte} resizeMode="contain" accessibilityLabel={descricao}
              style={{ width: larguraDesenho, height: larguraDesenho * proporcao }} />
          </ScrollView>
        )}
      </View>
      {rola && (
        <View style={styles.dicaArrastar}>
          <Ionicons name="swap-horizontal-outline" size={15} color="#64748b" />
          <Text style={styles.dicaArrastarTexto}>Arraste o desenho para o lado</Text>
        </View>
      )}
    </View>
  );
}

function LinhaConfig({ rotulo, valor, cor }: { rotulo: string; valor: string; cor?: string }) {
  return (
    <View style={styles.linhaConfig}>
      <Text style={styles.rotuloConfig}>{rotulo}</Text>
      <Text style={[styles.valorConfig, cor ? { color: cor } : null]}>{valor}</Text>
    </View>
  );
}

function Paragrafo({ children }: { children: React.ReactNode }) {
  return <Text style={styles.paragrafo}>{children}</Text>;
}

function Bolinha({ cor }: { cor: string }) {
  return <View style={[styles.bolinha, { backgroundColor: cor }]} />;
}

export default function GuiaTecnicoScreen() {
  const insets = useSafeAreaInsets();
  const [abertas, setAbertas] = useState<Record<string, boolean>>({ rede: true });

  function alternar(chave: string) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAbertas(a => ({ ...a, [chave]: !a[chave] }));
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.voltar}
          accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={25} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitulo}>Guia técnico</Text>
          <Text style={styles.headerSubtitulo}>Consulta rápida · funciona sem internet</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 25 }]}>
        <Secao icone="git-network-outline" titulo="Rede balanceada comum"
          aberta={!!abertas.rede} onAlternar={() => alternar('rede')}>
          <Desenho fonte={require('../../assets/images/rede-balanceada.png')}
            descricao="Esquema de rede balanceada: OLT, splitter 1/2, CEO 1 e CEO 2 com splitter 1/8 e 8 CTOs cada, todas com -18 dBm" />
          <Paragrafo>
            A <Text style={styles.negrito}>OLT</Text> manda o sinal pela porta <Text style={styles.negrito}>PON 1</Text>.
            O primeiro <Text style={styles.negrito}>splitter 1/2</Text> divide esse sinal em dois ramos iguais
            (perde 3,7 dB): um vai para a <Text style={styles.negrito}>CEO 1</Text> e o outro para a <Text style={styles.negrito}>CEO 2</Text>.
          </Paragrafo>
          <Paragrafo>
            Dentro de cada CEO, um <Text style={styles.negrito}>splitter 1/8</Text> divide de novo (perde 10,5 dB)
            e alimenta <Text style={styles.negrito}>8 CTOs</Text>. Assim, uma PON atende 16 CTOs.
          </Paragrafo>
          <Paragrafo>
            É <Text style={styles.negrito}>balanceada</Text> porque todos os ramos passam pelos mesmos splitters:
            a perda é igual em todos os caminhos (3,7 + 10,5 = 14,2 dB), então todas as CTOs
            ficam com o mesmo sinal, cerca de <Text style={styles.negrito}>−18 dBm</Text> no exemplo.
            Uma CTO com sinal bem diferente das outras indica problema no caminho dela.
          </Paragrafo>
        </Secao>

        <Secao icone="git-branch-outline" titulo="Rede balanceada duplicada"
          aberta={!!abertas.duplicada} onAlternar={() => alternar('duplicada')}>
          <Desenho fonte={require('../../assets/images/rede-balanceada-duplicada.png')}
            descricao="Esquema de rede balanceada duplicada: OLT com PON 1 para a CEO 1 e PON 2 pela fibra verde para a CEO 2, cada CEO com splitter 1/8 e 8 CTOs com splitter 1/16" />
          <Paragrafo>
            Aqui não há splitter 1/2: cada CEO recebe uma <Text style={styles.negrito}>PON só dela</Text>.
            A <Text style={styles.negrito}>PON 1</Text> vai para a <Text style={styles.negrito}>CEO 1</Text> e
            a <Text style={styles.negrito}>PON 2</Text> chega pela <Text style={[styles.negrito, { color: '#16a34a' }]}>fibra verde</Text> na <Text style={styles.negrito}>CEO 2</Text>.
          </Paragrafo>
          <Paragrafo>
            Em cada CEO, um <Text style={styles.negrito}>splitter 1/8</Text> (−10,5 dB) alimenta <Text style={styles.negrito}>8 CTOs</Text>,
            e cada CTO tem um <Text style={styles.negrito}>splitter 1/16</Text> (−13,7 dB) para os clientes.
          </Paragrafo>
          <Paragrafo>
            Continua balanceada: todo cliente passa por 1/8 + 1/16, então a perda dos splitters é
            igual em todos os ramos: 10,5 + 13,7 = <Text style={styles.negrito}>24,2 dB</Text>.
            Cada PON atende 8 CTOs × 16 = 128 clientes.
          </Paragrafo>
        </Secao>

        <Secao icone="color-palette-outline" titulo="Padrão de cores das fibras"
          aberta={!!abertas.cores} onAlternar={() => alternar('cores')}>
          <View style={styles.gradeCores}>
            {CORES_FIBRAS.map((c, i) => (
              <View key={c.nome} style={styles.itemCor}>
                <Text style={styles.numeroCor}>{i + 1}</Text>
                <Bolinha cor={c.cor} />
                <Text style={styles.nomeCor}>{c.nome}</Text>
              </View>
            ))}
          </View>
          <View style={styles.aviso}>
            <Ionicons name="information-circle-outline" size={20} color={AZUL} />
            <Text style={styles.avisoTexto}>
              Os <Text style={styles.negrito}>tubos</Text> seguem a mesma sequência: tubo 1 verde,
              tubo 2 amarelo, tubo 3 branco e assim por diante. Dentro de cada tubo as fibras
              recomeçam no verde.
            </Text>
          </View>
        </Secao>

        <Secao icone="analytics-outline" titulo="Perdas de splitter"
          aberta={!!abertas.perdas} onAlternar={() => alternar('perdas')}>
          {PERDAS_SPLITTER.map((p, i) => (
            <View key={p.tipo}
              style={[styles.linhaPerda, i === PERDAS_SPLITTER.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={styles.seloSplitter}>
                <Text style={styles.seloSplitterTexto}>{p.tipo}</Text>
              </View>
              <Text style={styles.saidas}>{p.saidas}</Text>
              <Text style={styles.perda}>{p.perda}</Text>
            </View>
          ))}
          <View style={styles.aviso}>
            <Ionicons name="calculator-outline" size={20} color={AZUL} />
            <Text style={styles.avisoTexto}>
              Splitters em sequência somam as perdas. Exemplo: 1/2 + 1/8 = 3,7 + 10,5 = <Text style={styles.negrito}>14,2 dB</Text>.
            </Text>
          </View>
        </Secao>

        <Secao icone="wifi-outline" titulo="Roteadores padrão BLUS"
          aberta={!!abertas.roteadores} onAlternar={() => alternar('roteadores')}>
          <Desenho fonte={require('../../assets/images/roteadores-blus.png')}
            proporcao={792 / 2400}
            descricao="Roteador primário com LAN 192.168.2.1 ligado da porta LAN para a porta WAN do roteador secundário, que tem IP fixo 192.168.2.200 e LAN 192.168.3.1" />
          <Paragrafo>
            O <Text style={styles.negrito}>IP de LAN</Text> é o endereço do próprio roteador para os aparelhos
            ligados nele. A <Text style={[styles.negrito, { color: LARANJA }]}>conexão WAN com IP fixo</Text> do
            secundário é outra configuração: é como ele entra na rede do primário, com um IP da
            mesma faixa do primário (192.168.2.x).
          </Paragrafo>
          <Paragrafo>
            O cabo sai de uma porta <Text style={styles.negrito}>LAN do primário</Text> e entra na
            porta <Text style={styles.negrito}>WAN do secundário</Text>.
          </Paragrafo>

          <Text style={styles.subtitulo}>Roteador primário</Text>
          <LinhaConfig rotulo="IP de LAN" valor="192.168.2.1" cor={AZUL} />

          <Text style={styles.subtitulo}>Roteador secundário</Text>
          <LinhaConfig rotulo="Conexão WAN" valor="IP fixo" cor={LARANJA} />
          <LinhaConfig rotulo="IP" valor="192.168.2.200" cor={LARANJA} />
          <LinhaConfig rotulo="Máscara" valor="255.255.255.0" cor={LARANJA} />
          <LinhaConfig rotulo="Gateway" valor="192.168.2.1" cor={LARANJA} />
          <LinhaConfig rotulo="IP de LAN" valor="192.168.3.1" cor={AZUL} />

          <View style={styles.aviso}>
            <Ionicons name="globe-outline" size={20} color={AZUL} />
            <Text style={styles.avisoTexto}>
              Gerência remota: <Text style={styles.negrito}>porta 8080</Text>.
            </Text>
          </View>
        </Secao>

        <Text style={styles.rodape}>INFRA SYSTEM • Gestão de infraestrutura óptica</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { backgroundColor: AZUL, paddingHorizontal: 20, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 14 },
  voltar: { padding: 6 },
  headerTitulo: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  headerSubtitulo: { color: '#dbeafe', fontSize: 12, marginTop: 5 },
  conteudo: { padding: 16, gap: 15, width: '100%', maxWidth: 700, alignSelf: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' },
  cabecalhoSecao: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  iconeSecao: { backgroundColor: '#eff6ff', width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tituloSecao: { flex: 1, color: AZUL, fontSize: 17, fontWeight: 'bold' },
  corpoSecao: { paddingHorizontal: 16, paddingBottom: 18, gap: 12 },
  quadroDesenho: { backgroundColor: AZUL_ESCURO, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 8 },
  dicaArrastar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 },
  dicaArrastarTexto: { fontSize: 12, color: '#64748b' },
  subtitulo: { fontSize: 13, fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', marginTop: 4 },
  linhaConfig: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  rotuloConfig: { fontSize: 15, color: '#64748b' },
  valorConfig: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  paragrafo: { fontSize: 15, lineHeight: 22, color: '#334155' },
  negrito: { fontWeight: 'bold', color: '#0f172a' },
  gradeCores: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  itemCor: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingRight: 8 },
  numeroCor: { width: 24, textAlign: 'right', fontSize: 15, fontWeight: 'bold', color: '#64748b' },
  bolinha: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1' },
  nomeCor: { fontSize: 15, color: '#0f172a', fontWeight: '500' },
  aviso: { flexDirection: 'row', gap: 10, backgroundColor: '#eff6ff', borderRadius: 12, padding: 12, alignItems: 'flex-start' },
  avisoTexto: { flex: 1, fontSize: 14, lineHeight: 20, color: '#334155' },
  linhaPerda: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  seloSplitter: { backgroundColor: AZUL, borderRadius: 8, paddingVertical: 6, minWidth: 58, alignItems: 'center' },
  seloSplitterTexto: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  saidas: { flex: 1, fontSize: 15, color: '#64748b' },
  perda: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  rodape: { color: '#64748b', textAlign: 'center', fontSize: 12 },
});
