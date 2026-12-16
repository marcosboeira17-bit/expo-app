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
const VERDE = '#16a34a';
const AMARELO = '#ca8a04';
type Icone = React.ComponentProps<typeof Ionicons>['name'];

// Padrão ABNT. Texto claro nas cores escuras para continuar legível.
const CORES_FIBRAS: { nome: string; cor: string; texto: string }[] = [
  { nome: 'Verde', cor: '#00b050', texto: '#0f172a' },
  { nome: 'Amarelo', cor: '#ffff00', texto: '#0f172a' },
  { nome: 'Branco', cor: '#ffffff', texto: '#0f172a' },
  { nome: 'Azul', cor: '#00b0f0', texto: '#0f172a' },
  { nome: 'Vermelho', cor: '#ff0000', texto: '#ffffff' },
  { nome: 'Violeta', cor: '#7f2fa6', texto: '#ffffff' },
  { nome: 'Marrom', cor: '#a5652f', texto: '#ffffff' },
  { nome: 'Rosa', cor: '#ff3399', texto: '#0f172a' },
  { nome: 'Preto', cor: '#000000', texto: '#ffffff' },
  { nome: 'Cinza', cor: '#808080', texto: '#ffffff' },
  { nome: 'Laranja', cor: '#ff9900', texto: '#0f172a' },
  { nome: 'Aqua', cor: '#00ffff', texto: '#0f172a' },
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

function CelulaCor({ indice }: { indice: number }) {
  const c = CORES_FIBRAS[indice];
  return (
    <View style={[styles.celulaTabela, styles.celulaCor, { backgroundColor: c.cor }]}>
      <Text style={[styles.textoCor, { color: c.texto }]}>{c.nome}</Text>
    </View>
  );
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
          <Desenho fonte={require('../../assets/images/rede-balanceada-comum-fibras.png')}
            proporcao={720 / 2400}
            descricao="Rede balanceada comum: PON 1 na fibra verde até o splitter 1/2 da CEO 1; uma perna vai para o splitter 1/8 da CEO 1 e a outra segue na verde até o splitter 1/8 da CEO 2. Fibras amarelas de reserva." />
          <Paragrafo>
            Uma PON alimenta as duas CEOs. A <Text style={styles.negrito}>PON 1</Text> chega na <Text style={styles.negrito}>CEO 1</Text> pela fibra <Text style={[styles.negrito, { color: VERDE }]}>verde</Text> e
            entra no <Text style={styles.negrito}>splitter 1/2</Text> (−3,7 dB).
          </Paragrafo>
          <Paragrafo>
            Uma perna do 1/2 alimenta o <Text style={styles.negrito}>splitter 1/8</Text> da CEO 1. A outra perna segue na fibra <Text style={[styles.negrito, { color: VERDE }]}>verde</Text> até
            a <Text style={styles.negrito}>CEO 2</Text> e liga no splitter 1/8 dela (−10,5 dB). Cada 1/8 alimenta <Text style={styles.negrito}>8 CTOs</Text>,
            e todas as CTOs da rede comum são <Text style={styles.negrito}>1/8</Text> (−10,5 dB).
          </Paragrafo>
          <Paragrafo>
            A fibra <Text style={[styles.negrito, { color: AMARELO }]}>amarela</Text> entre a CEO 1 e a CEO 2 é <Text style={styles.negrito}>reserva</Text>. A <Text style={[styles.negrito, { color: AMARELO }]}>amarela</Text> que vem da OLT até a CEO 1 fica
            guardada para <Text style={styles.negrito}>dobrar a rede</Text> (veja a rede balanceada dobrada).
          </Paragrafo>
          <Paragrafo>
            É <Text style={styles.negrito}>balanceada</Text> porque todos os ramos passam pelos mesmos splitters: a perda é igual em
            todos os caminhos. Até a CTO são 3,7 + 10,5 = 14,2 dB, então todas as CTOs ficam com o
            mesmo sinal, cerca de <Text style={styles.negrito}>−18 dBm</Text> no exemplo. Somando o 1/8 da CTO, a perda
            dos splitters até o cliente é 3,7 + 10,5 + 10,5 = <Text style={styles.negrito}>24,7 dB</Text>. Uma CTO com sinal bem diferente das outras indica
            problema no caminho dela.
          </Paragrafo>
        </Secao>

        <Secao icone="git-branch-outline" titulo="Rede balanceada dobrada"
          aberta={!!abertas.dobrada} onAlternar={() => alternar('dobrada')}>
          <Desenho fonte={require('../../assets/images/rede-balanceada-dobrada.png')}
            proporcao={720 / 2400}
            descricao="Rede balanceada dobrada: PON 1 na fibra verde até o splitter 1/8 da CEO 1; PON 2 na fibra amarela até a CEO 1, fusão, e segue na verde até o splitter 1/8 da CEO 2. CTOs com splitter 1/16." />
          <Paragrafo>
            Aqui cada PON alimenta uma CEO, sem splitter 1/2. A <Text style={styles.negrito}>PON 1</Text> vai na fibra <Text style={[styles.negrito, { color: VERDE }]}>verde</Text> até
            o <Text style={styles.negrito}>splitter 1/8</Text> da <Text style={styles.negrito}>CEO 1</Text>.
          </Paragrafo>
          <Paragrafo>
            A <Text style={styles.negrito}>PON 2</Text> vai na fibra <Text style={[styles.negrito, { color: AMARELO }]}>amarela</Text> até a CEO 1, passa direto (fusão) e segue na fibra <Text style={[styles.negrito, { color: VERDE }]}>verde</Text> até
            o splitter 1/8 da <Text style={styles.negrito}>CEO 2</Text>, no mesmo padrão da rede balanceada comum. A <Text style={[styles.negrito, { color: AMARELO }]}>amarela</Text> entre as
            CEOs continua de reserva.
          </Paragrafo>
          <Paragrafo>
            Como cada PON atende metade das CTOs, as CTOs usam <Text style={styles.negrito}>splitter 1/16</Text> (−13,7 dB). A perda é
            igual em todos os ramos: 10,5 + 13,7 = <Text style={styles.negrito}>24,2 dB</Text>.
          </Paragrafo>
        </Secao>

        <Secao icone="color-palette-outline" titulo="Padrão de cores das fibras"
          aberta={!!abertas.cores} onAlternar={() => alternar('cores')}>
          <View style={styles.tabela}>
            <View style={styles.linhaTabela}>
              <View style={[styles.celulaTabela, styles.celulaNumero, styles.cabecalhoTabela]}>
                <Text style={styles.textoCabecalho}>Fibra</Text>
              </View>
              <View style={[styles.celulaTabela, styles.celulaCor, styles.cabecalhoTabela]}>
                <Text style={styles.textoCabecalho}>Tubo de 12 F.O</Text>
              </View>
              <View style={[styles.celulaTabela, styles.celulaCor, styles.cabecalhoTabela]}>
                <Text style={styles.textoCabecalho}>Tubo de 6 F.O</Text>
              </View>
            </View>
            {CORES_FIBRAS.map((c, i) => (
              <View key={c.nome} style={styles.linhaTabela}>
                <View style={[styles.celulaTabela, styles.celulaNumero, { backgroundColor: i % 2 ? '#ffffff' : '#e5e7eb' }]}>
                  <Text style={styles.textoNumero}>{i + 1}</Text>
                </View>
                <CelulaCor indice={i} />
                {/* Tubo de 6: as 6 primeiras cores e depois repete. */}
                <CelulaCor indice={i % 6} />
              </View>
            ))}
          </View>
          <Text style={styles.legendaTabela}>Padrão ABNT. No tubo de 6 F.O, as fibras 7 a 12 repetem verde, amarelo, branco, azul, vermelho e violeta.</Text>
          <View style={styles.aviso}>
            <Ionicons name="information-circle-outline" size={20} color={AZUL} />
            <Text style={styles.avisoTexto}>
              Os <Text style={styles.negrito}>tubos</Text> seguem a mesma sequência do tubo de 12:
              tubo 1 verde, tubo 2 amarelo, tubo 3 branco e assim por diante. Dentro de cada tubo
              as fibras recomeçam no verde.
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
          <LinhaConfig rotulo="DNS primário" valor="10.250.250.254" cor={LARANJA} />
          <LinhaConfig rotulo="DNS secundário" valor="1.1.1.1" cor={LARANJA} />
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
  tabela: { borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#1e3a8a', gap: 2, backgroundColor: '#1e3a8a' },
  linhaTabela: { flexDirection: 'row', gap: 2 },
  celulaTabela: { paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  celulaNumero: { width: 58 },
  celulaCor: { flex: 1 },
  cabecalhoTabela: { backgroundColor: AZUL },
  textoCabecalho: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  textoNumero: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  textoCor: { fontSize: 15, fontWeight: 'bold' },
  legendaTabela: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  aviso: { flexDirection: 'row', gap: 10, backgroundColor: '#eff6ff', borderRadius: 12, padding: 12, alignItems: 'flex-start' },
  avisoTexto: { flex: 1, fontSize: 14, lineHeight: 20, color: '#334155' },
  linhaPerda: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  seloSplitter: { backgroundColor: AZUL, borderRadius: 8, paddingVertical: 6, minWidth: 58, alignItems: 'center' },
  seloSplitterTexto: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  saidas: { flex: 1, fontSize: 15, color: '#64748b' },
  perda: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  rodape: { color: '#64748b', textAlign: 'center', fontSize: 12 },
});
