import React, { useEffect, useMemo, useState } from 'react';
import { mensagemErro } from '../services/filaOrdens';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, FlatList, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RotuloCampo, ErroCampo, CORES_VALIDACAO } from './RotuloCampo';
import { buscarRedesCaixas, chaveBusca, cidadeDaLista, daCidade, type RedesCaixas } from '../services/redesCaixas';

// ==========================================
// CAMPOS REDE E CAIXA COM PESQUISA
// ==========================================
// Abrem uma lista com as redes e caixas importadas no mapa, com
// pesquisa pelo nome. Não dá para digitar uma rede/caixa que não existe.
// Escolher a caixa preenche a rede.
// cidade: com Taquara/Parobé, só as redes e caixas dela; '' = escolha a
// cidade primeiro; texto livre (O.S. antiga) ou sem a prop = todas.

const AZUL = '#0d47a1';
const MAX_ITENS = 150;

type Item = { chave: string; nome: string; detalhe: string; rede?: string | null };

export default function CampoRedeCaixa({ rede, caixa, onChange, desabilitado = false, cidade, redeObrigatoria = false, erroRede }: {
  rede: string;
  // Mostra o asterisco na Rede e a mensagem de erro quando faltou preencher.
  redeObrigatoria?: boolean;
  erroRede?: string | null;
  caixa: string;
  onChange: (valores: { rede: string; caixa: string }) => void;
  desabilitado?: boolean;
  cidade?: string;
}) {
  const [dados, setDados] = useState<RedesCaixas | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<'rede' | 'caixa' | null>(null);

  async function carregar(forcar = false) {
    setCarregando(true);
    setErro(null);
    try {
      setDados(await buscarRedesCaixas(forcar));
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível carregar as redes e caixas.'));
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => { void carregar(); }, []);

  const semCadastro = dados !== null && dados.caixas.length === 0;
  const semCidade = cidade !== undefined && !cidade.trim();
  const cidadeFiltro = cidade ? cidadeDaLista(cidade, dados?.cidades) : null;

  function escolher(tipo: 'rede' | 'caixa', item: Item | null) {
    setAberto(null);
    if (tipo === 'rede') {
      const nova = item?.nome ?? '';
      // Caixa de outra rede deixa de valer.
      const c = dados?.caixas.find(x => chaveBusca(x.nome) === chaveBusca(caixa));
      const manterCaixa = !nova || !c?.rede || chaveBusca(c.rede) === chaveBusca(nova);
      onChange({ rede: nova, caixa: manterCaixa ? caixa : '' });
    } else {
      onChange({ rede: item?.rede ?? rede, caixa: item?.nome ?? '' });
    }
  }

  // Sem lista (sem internet ou mapa sem caixas): campos livres; o servidor confere ao salvar.
  if (erro || semCadastro) {
    return (
      <View>
        {erro && (
          <TouchableOpacity style={styles.avisoErro} onPress={() => void carregar(true)}>
            <Ionicons name="refresh" size={16} color="#9a3412" />
            <Text style={styles.avisoErroTexto}>{erro} Toque para tentar de novo.</Text>
          </TouchableOpacity>
        )}
        <CampoTexto label="Rede" obrigatorio={redeObrigatoria} erro={erroRede} valor={rede} maxLength={100} desabilitado={desabilitado}
          onChange={t => onChange({ rede: t, caixa })} />
        <CampoTexto label="Caixa" valor={caixa} maxLength={50} desabilitado={desabilitado}
          onChange={t => onChange({ rede, caixa: t })} />
      </View>
    );
  }

  const totalRedes = dados ? dados.redes.filter(r => daCidade(r, cidadeFiltro)).length : 0;
  const totalCaixas = dados ? dados.caixas.filter(c => daCidade(c, cidadeFiltro)).length : 0;

  return (
    <View>
      <Botao label="Rede" obrigatorio={redeObrigatoria} erro={erroRede} valor={rede}
        placeholder={semCidade ? 'Escolha a cidade primeiro' : 'Pesquisar rede (ex.: IN3)'}
        carregando={carregando} desabilitado={desabilitado || (semCidade && !rede)}
        onPress={() => setAberto('rede')} onLimpar={rede ? () => escolher('rede', null) : undefined} />
      <Botao label="Caixa" valor={caixa}
        placeholder={semCidade ? 'Escolha a cidade primeiro' : 'Pesquisar caixa pelo nome'}
        carregando={carregando} desabilitado={desabilitado || (semCidade && !caixa)}
        onPress={() => setAberto('caixa')} onLimpar={caixa ? () => escolher('caixa', null) : undefined} />
      {!carregando && dados && (
        <Text style={styles.ajuda}>
          {semCidade
            ? 'Escolha a cidade no Local do serviço para ver as redes e caixas dela.'
            : `${totalRedes} redes e ${totalCaixas} caixas${cidadeFiltro ? ` de ${cidadeFiltro}` : ' do mapa'}. Ao escolher a caixa, a rede é preenchida.`}
        </Text>
      )}

      {aberto && dados && (
        <ListaPesquisa
          tipo={aberto}
          dados={dados}
          rede={rede}
          cidade={cidadeFiltro}
          onFechar={() => setAberto(null)}
          onEscolher={item => escolher(aberto, item)}
        />
      )}
    </View>
  );
}

function ListaPesquisa({ tipo, dados, rede, cidade, onFechar, onEscolher }: {
  tipo: 'rede' | 'caixa';
  dados: RedesCaixas;
  rede: string;
  cidade: string | null;
  onFechar: () => void;
  onEscolher: (item: Item) => void;
}) {
  const insets = useSafeAreaInsets();
  const [texto, setTexto] = useState('');
  const redeAtual = dados.redes.find(r => chaveBusca(r.nome) === chaveBusca(rede));
  const [soDaRede, setSoDaRede] = useState(true);
  const filtrarRede = tipo === 'caixa' && !!redeAtual && soDaRede;

  const { itens, total } = useMemo(() => {
    const termos = chaveBusca(texto).split(' ').filter(Boolean);
    const bate = (s: string) => termos.every(t => s.includes(t));
    const todos: Item[] = tipo === 'rede'
      ? dados.redes
          .filter(r => daCidade(r, cidade) && bate(chaveBusca(`${r.nome} ${r.olt ?? ''}`)))
          .map(r => ({
            chave: r.nome,
            nome: r.nome,
            detalhe: [r.olt ? `OLT ${r.olt}` : null, `${r.caixas} caixa(s)`].filter(Boolean).join(' · '),
          }))
      : dados.caixas
          .filter(c => daCidade(c, cidade) && (!filtrarRede || chaveBusca(c.rede) === chaveBusca(redeAtual!.nome)) &&
            bate(chaveBusca(`${c.nome} ${c.endereco ?? ''}`)))
          .map(c => ({
            chave: c.nome,
            nome: c.nome,
            rede: c.rede,
            detalhe: [c.rede ? `Rede ${c.rede}` : 'Sem rede', c.endereco].filter(Boolean).join(' · '),
          }));
    return { itens: todos.slice(0, MAX_ITENS), total: todos.length };
  }, [texto, tipo, dados, filtrarRede, redeAtual, cidade]);

  return (
    <Modal visible animationType="slide" onRequestClose={onFechar}>
      <View style={[styles.modal, { paddingTop: insets.top + 10, paddingBottom: insets.bottom }]}>
        <View style={styles.modalTopo}>
          <TouchableOpacity onPress={onFechar} accessibilityLabel="Fechar">
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.modalTitulo}>
            {tipo === 'rede' ? 'Escolher rede' : 'Escolher caixa'}{cidade ? ` · ${cidade}` : ''}
          </Text>
        </View>
        <View style={styles.pesquisa}>
          <Ionicons name="search" size={18} color="#64748b" />
          <TextInput
            style={styles.pesquisaInput}
            value={texto}
            onChangeText={setTexto}
            placeholder={tipo === 'rede' ? 'Digite o nome da rede' : 'Digite o nome da caixa ou a rua'}
            placeholderTextColor="#94a3b8"
            autoFocus
            autoCapitalize="characters"
            autoCorrect={false}
          />
          {texto.length > 0 && (
            <TouchableOpacity onPress={() => setTexto('')} accessibilityLabel="Limpar pesquisa">
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
        {tipo === 'caixa' && redeAtual && (
          <TouchableOpacity style={styles.filtroRede} onPress={() => setSoDaRede(!soDaRede)}>
            <Ionicons name={soDaRede ? 'checkbox' : 'square-outline'} size={18} color={AZUL} />
            <Text style={styles.filtroRedeTexto}>Só caixas da rede {redeAtual.nome}</Text>
          </TouchableOpacity>
        )}
        <FlatList
          data={itens}
          keyExtractor={i => i.chave}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.item} onPress={() => onEscolher(item)}>
              <Text style={styles.itemNome}>{item.nome}</Text>
              {!!item.detalhe && <Text style={styles.itemDetalhe}>{item.detalhe}</Text>}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.vazio}>{tipo === 'rede' ? 'Nenhuma rede encontrada.' : 'Nenhuma caixa encontrada.'}</Text>
          }
          ListFooterComponent={total > MAX_ITENS
            ? <Text style={styles.vazio}>Mostrando {MAX_ITENS} de {total}. Digite mais para filtrar.</Text>
            : null}
        />
      </View>
    </Modal>
  );
}

function Botao({ label, valor, placeholder, carregando, desabilitado, onPress, onLimpar, obrigatorio = false, erro }: {
  label: string;
  obrigatorio?: boolean;
  erro?: string | null;
  valor: string;
  placeholder: string;
  carregando: boolean;
  desabilitado: boolean;
  onPress: () => void;
  onLimpar?: () => void;
}) {
  return (
    <View style={styles.campo}>
      <RotuloCampo texto={label} obrigatorio={obrigatorio} />
      <TouchableOpacity
        style={[styles.seletor, desabilitado && styles.desabilitado, !!erro && styles.comErro]}
        onPress={onPress}
        disabled={desabilitado || carregando}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${valor || 'não escolhida'}`}
      >
        <Ionicons name="search" size={16} color="#64748b" style={{ marginRight: 8 }} />
        <Text style={[styles.seletorTexto, !valor && styles.placeholder]} numberOfLines={1}>
          {valor || (carregando ? 'Carregando...' : placeholder)}
        </Text>
        {carregando ? (
          <ActivityIndicator size="small" color={AZUL} />
        ) : onLimpar && !desabilitado ? (
          <TouchableOpacity onPress={onLimpar} hitSlop={10} accessibilityLabel={`Limpar ${label}`}>
            <Ionicons name="close-circle" size={20} color="#94a3b8" />
          </TouchableOpacity>
        ) : (
          <Ionicons name="chevron-down" size={18} color="#64748b" />
        )}
      </TouchableOpacity>
      <ErroCampo texto={erro} />
    </View>
  );
}

function CampoTexto({ label, valor, onChange, maxLength, desabilitado, obrigatorio = false, erro }: {
  label: string;
  obrigatorio?: boolean;
  erro?: string | null;
  valor: string;
  onChange: (t: string) => void;
  maxLength: number;
  desabilitado: boolean;
}) {
  return (
    <View style={styles.campo}>
      <RotuloCampo texto={label} obrigatorio={obrigatorio} />
      <TextInput
        style={[styles.input, !!erro && styles.comErro]}
        value={valor}
        onChangeText={onChange}
        maxLength={maxLength}
        editable={!desabilitado}
        placeholderTextColor="#94a3b8"
      />
      <ErroCampo texto={erro} />
    </View>
  );
}

const styles = StyleSheet.create({
  campo: { marginBottom: 15 },
  label: { color: '#334155', fontSize: 13, fontWeight: '600', marginBottom: 7 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, minHeight: 48, fontSize: 15, color: '#0f172a' },
  seletor: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, minHeight: 48, flexDirection: 'row', alignItems: 'center' },
  seletorTexto: { fontSize: 15, color: '#0f172a', flex: 1 },
  placeholder: { color: '#94a3b8' },
  desabilitado: { backgroundColor: '#f1f5f9' },
  comErro: { borderColor: CORES_VALIDACAO.borda, backgroundColor: CORES_VALIDACAO.fundo },
  ajuda: { color: '#64748b', fontSize: 12, marginTop: -6, marginBottom: 15 },
  avisoErro: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#fff7ed', borderRadius: 8, padding: 10, marginBottom: 12 },
  avisoErroTexto: { color: '#9a3412', fontSize: 13, flex: 1 },
  modal: { flex: 1, backgroundColor: '#f8fafc' },
  modalTopo: { backgroundColor: AZUL, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingBottom: 14, marginTop: -10, paddingTop: 10 },
  modalTitulo: { color: '#fff', fontSize: 18, fontWeight: '700' },
  pesquisa: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', margin: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12 },
  pesquisaInput: { flex: 1, minHeight: 46, fontSize: 15, color: '#0f172a' },
  filtroRede: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  filtroRedeTexto: { color: '#334155', fontSize: 14 },
  item: { backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#eef2f7' },
  itemNome: { color: '#0f172a', fontSize: 15, fontWeight: '600' },
  itemDetalhe: { color: '#64748b', fontSize: 12, marginTop: 2 },
  vazio: { color: '#64748b', textAlign: 'center', padding: 18 },
});
