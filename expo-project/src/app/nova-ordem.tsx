import React, { useCallback, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, Image,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buscarTecnicos, criarOrdemServico, enviarFotoOrdem } from '../services/ordensServico';

type Opcao = { label: string; value: string };
const AZUL = '#0d47a1';

const PRIORIDADES: Opcao[] = [
  { label: 'Baixa', value: '0' },
  { label: 'Média', value: '1' },
  { label: 'Alta', value: '2' },
  { label: 'Crítica', value: '3' },
];
const TIPOS_SERVICO: Opcao[] = [
  { label: 'Rompimento', value: '0' },
  { label: 'Expansão', value: '1' },
  { label: 'Atenuação', value: '2' },
  { label: 'Manutenção', value: '3' },
];
const TURNOS: Opcao[] = [
  { label: 'Manhã', value: '0' },
  { label: 'Tarde', value: '1' },
];

function Campo({ label, value, onChangeText, placeholder, multiline = false, maxLength }: {
  label: string;
  value: string;
  onChangeText: (texto: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.textarea]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        multiline={multiline}
        maxLength={maxLength}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
}

function Seletor({ label, valor, opcoes, onSelecionar, placeholder = 'Selecione...' }: {
  label: string;
  valor: string;
  opcoes: Opcao[];
  onSelecionar: (valor: string) => void;
  placeholder?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const selecionado = opcoes.find(item => item.value === valor);
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.seletor} onPress={() => setAberto(!aberto)}>
        <Text style={[styles.seletorTexto, !selecionado && styles.placeholder]}>
          {selecionado?.label ?? placeholder}
        </Text>
        <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color="#64748b" />
      </TouchableOpacity>
      {aberto && (
        <View style={styles.opcoes}>
          {opcoes.length === 0 ? (
            <Text style={styles.opcaoVazia}>Nenhuma opção disponível.</Text>
          ) : opcoes.map(item => (
            <TouchableOpacity key={item.value} style={styles.opcao} onPress={() => {
              onSelecionar(item.value);
              setAberto(false);
            }}>
              <Text style={styles.opcaoTexto}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function Secao({ titulo, icone, children }: {
  titulo: string;
  icone: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.secao}>
      <View style={styles.secaoCabecalho}>
        <Ionicons name={icone} size={18} color={AZUL} />
        <Text style={styles.secaoTitulo}>{titulo}</Text>
      </View>
      <View style={styles.secaoConteudo}>{children}</View>
    </View>
  );
}

function validarData(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [ano, mes, dia] = data.split('-').map(Number);
  const dataUtc = new Date(Date.UTC(ano, mes - 1, dia));
  return dataUtc.getUTCFullYear() === ano &&
    dataUtc.getUTCMonth() === mes - 1 &&
    dataUtc.getUTCDate() === dia;
}

export default function NovaOrdemScreen() {
  const insets = useSafeAreaInsets();
  const [titulo, setTitulo] = useState('');
  const [prioridade, setPrioridade] = useState('0');
  const [tipoServico, setTipoServico] = useState('');
  const [localServico, setLocalServico] = useState('');
  const [descricao, setDescricao] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [rede, setRede] = useState('');
  const [caixa, setCaixa] = useState('');
  const [dataEntrega, setDataEntrega] = useState('');
  const [turnoEntrega, setTurnoEntrega] = useState('');
  const [tecnico, setTecnico] = useState('');
  const [tecnicos, setTecnicos] = useState<Opcao[]>([]);
  const [carregandoTecnicos, setCarregandoTecnicos] = useState(true);
  const [erroTecnicos, setErroTecnicos] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [fotos, setFotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [etapa, setEtapa] = useState('');
  const [ordemCriadaId, setOrdemCriadaId] = useState<number | null>(null);

  async function selecionarFotos() {
    if (salvando) return;
    try {
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: Math.max(1, 5 - fotos.length),
      });
      if (!resultado.canceled) {
        setFotos(atuais => [...atuais, ...resultado.assets].slice(0, 5));
      }
    } catch (erro) {
      Alert.alert('Erro ao selecionar', erro instanceof Error ? erro.message : 'Não foi possível selecionar imagens.');
    }
  }

  async function tirarFoto() {
    if (salvando || fotos.length >= 5) return;
    try {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        Alert.alert('Permissão necessária', 'Autorize o acesso à câmera.');
        return;
      }
      const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!resultado.canceled) setFotos(atuais => [...atuais, ...resultado.assets].slice(0, 5));
    } catch (erro) {
      Alert.alert('Câmera indisponível', erro instanceof Error ? erro.message : 'Não foi possível abrir a câmera.');
    }
  }

  const carregarTecnicos = useCallback(async () => {
    setCarregandoTecnicos(true);
    setErroTecnicos(null);
    try {
      const dados = await buscarTecnicos();
      setTecnicos(dados.map(item => ({ label: item.nome, value: String(item.id) })));
    } catch (erro) {
      setTecnicos([]);
      setErroTecnicos(erro instanceof Error ? erro.message : 'Erro ao carregar técnicos.');
    } finally {
      setCarregandoTecnicos(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    carregarTecnicos();
  }, [carregarTecnicos]));

  async function salvar() {
    if (salvando) return;
    if (!titulo.trim() || !localServico.trim() || !descricao.trim() || tipoServico === '') {
      Alert.alert('Campos obrigatórios', 'Preencha título, tipo de serviço, local e descrição.');
      return;
    }
    if (titulo.trim().length > 100 || rede.trim().length > 100 || caixa.trim().length > 50) {
      Alert.alert('Limite de caracteres', 'Título e rede permitem até 100 caracteres; caixa permite até 50.');
      return;
    }
    const data = dataEntrega.trim();
    if (data && !validarData(data)) {
      Alert.alert('Data inválida', 'Informe a data no formato AAAA-MM-DD, por exemplo 2026-11-20.');
      return;
    }
    setSalvando(true);
    try {
      setEtapa(ordemCriadaId ? 'Enviando fotografias...' : 'Criando ordem de serviço...');
      const resultado = ordemCriadaId ? { id: ordemCriadaId } : await criarOrdemServico({
        titulo: titulo.trim(),
        localServico: localServico.trim(),
        descricao: descricao.trim(),
        prioridade: Number(prioridade),
        tipoServico: Number(tipoServico),
        observacoes: observacoes.trim(),
        rede: rede.trim() || null,
        caixa: caixa.trim() || null,
        dataEntrega: data || null,
        turnoEntrega: turnoEntrega === '' ? null : Number(turnoEntrega),
        tecnicoResponsavelId: tecnico === '' ? null : Number(tecnico),
      });
      setOrdemCriadaId(resultado.id);
      const falhas: string[] = [];
      for (let i = 0; i < fotos.length; i++) {
        setEtapa(`Enviando foto ${i + 1} de ${fotos.length}...`);
        try {
          await enviarFotoOrdem(resultado.id, fotos[i]);
        } catch (e) {
          falhas.push(`Foto ${i + 1}: ${e instanceof Error ? e.message : 'Falha no envio'}`);
        }
      }
      if (falhas.length) {
        Alert.alert('O.S. salva; algumas fotos falharam', `A O.S. #${resultado.id} foi cadastrada.\n${falhas.join('\n')}\n\nPara evitar duplicações, confira as fotos nos detalhes antes de tentar novamente.`, [
          { text: 'Ver ordens', onPress: () => router.replace('/ordens') },
        ]);
      } else {
        Alert.alert('Cadastro concluído!', `A O.S. #${resultado.id} e ${fotos.length} foto(s) foram salvas.`, [
          { text: 'Ver ordens', onPress: () => router.replace('/ordens') },
        ]);
      }
    } catch (erro) {
      Alert.alert('Erro ao cadastrar', erro instanceof Error ? erro.message : 'Não foi possível salvar a O.S.');
    } finally {
      setSalvando(false);
      setEtapa('');
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} disabled={salvando}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitulo}>Nova Ordem de Serviço</Text>
          <Text style={styles.headerSubtitulo}>Cadastre a solicitação de infraestrutura</Text>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 30 }]}>
        <Secao titulo="Solicitação" icone="document-text-outline">
          <Campo label="Título *" value={titulo} onChangeText={setTitulo} placeholder="Título da solicitação" maxLength={100} />
          <Seletor label="Prioridade *" valor={prioridade} opcoes={PRIORIDADES} onSelecionar={setPrioridade} />
          <Seletor label="Tipo do serviço *" valor={tipoServico} opcoes={TIPOS_SERVICO} onSelecionar={setTipoServico} placeholder="Selecione o tipo de serviço" />
          <Campo label="Local do serviço *" value={localServico} onChangeText={setLocalServico} placeholder="Localização da O.S." />
          <Campo label="Descrição do problema *" value={descricao} onChangeText={setDescricao} multiline placeholder="Descreva o serviço necessário" />
          <Campo label="Observações / Solicitação" value={observacoes} onChangeText={setObservacoes} multiline />
        </Secao>

        <Secao titulo="Rede e prazo" icone="git-network-outline">
          <Campo label="Rede" value={rede} onChangeText={setRede} maxLength={100} />
          <Campo label="Caixa" value={caixa} onChangeText={setCaixa} maxLength={50} />
          <Campo label="Data de entrega" value={dataEntrega} onChangeText={setDataEntrega} placeholder="AAAA-MM-DD" maxLength={10} />
          <Seletor label="Turno de entrega" valor={turnoEntrega} opcoes={TURNOS} onSelecionar={setTurnoEntrega} placeholder="Selecione o turno" />
        </Secao>

        <Secao titulo="Responsáveis" icone="people-outline">
          <View style={styles.campo}>
            <Text style={styles.label}>Operador</Text>
            <View style={styles.somenteLeitura}>
              <Text style={styles.somenteLeituraTexto}>Identificado automaticamente pelo login (JWT)</Text>
            </View>
          </View>
          <Seletor label="Técnico responsável" valor={tecnico} opcoes={tecnicos} onSelecionar={setTecnico} placeholder={carregandoTecnicos ? 'Carregando técnicos...' : 'Selecione um técnico (opcional)'} />
          {carregandoTecnicos && <ActivityIndicator color={AZUL} />}
          {erroTecnicos && (
            <View style={styles.aviso}>
              <Text style={styles.avisoTexto}>{erroTecnicos}</Text>
              <TouchableOpacity onPress={carregarTecnicos}>
                <Text style={styles.tentar}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={styles.campo}>
            <Text style={styles.label}>Projetista</Text>
            <View style={styles.somenteLeitura}>
              <Text style={styles.somenteLeituraTexto}>Definido automaticamente pelo servidor</Text>
            </View>
          </View>
        </Secao>

        <Secao titulo="Fotografias da solicitação" icone="images-outline">
          <View style={styles.fotos}>
            <Ionicons name="camera-outline" size={30} color={AZUL} />
            <Text style={styles.fotosTitulo}>Fotografias ({fotos.length}/5)</Text>
            <Text style={styles.fotosDescricao}>Selecione até 5 imagens para anexar à O.S.</Text>
            <View style={styles.botoesFotos}>
              <TouchableOpacity style={styles.botaoFoto} onPress={selecionarFotos} disabled={salvando || fotos.length >= 5}>
                <Ionicons name="images-outline" size={18} color="#fff" />
                <Text style={styles.botaoFotoTexto}>Galeria</Text>
              </TouchableOpacity>
              {Platform.OS !== 'web' && (
                <TouchableOpacity style={styles.botaoFoto} onPress={tirarFoto} disabled={salvando || fotos.length >= 5}>
                  <Ionicons name="camera-outline" size={18} color="#fff" />
                  <Text style={styles.botaoFotoTexto}>Câmera</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.gradeFotos}>
              {fotos.map((foto, indice) => (
                <View key={`${foto.uri}-${indice}`} style={styles.fotoItem}>
                  <Image source={{ uri: foto.uri }} style={styles.miniatura} />
                  <TouchableOpacity
                    style={styles.removerFoto}
                    disabled={salvando}
                    onPress={() => setFotos(atuais => atuais.filter((_, i) => i !== indice))}
                  >
                    <Ionicons name="close" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
            <Text style={styles.fotosAviso}>As fotos serão enviadas ao SQL Server após a criação da O.S.</Text>
          </View>
        </Secao>
        {!!etapa && <Text style={styles.etapa}>{etapa}</Text>}

        <TouchableOpacity style={[styles.botaoSalvar, salvando && styles.botaoDesabilitado]} onPress={salvar} disabled={salvando}>
          {salvando ? <ActivityIndicator color="#fff" /> : (
            <>
              <Ionicons name="save-outline" size={20} color="#fff" />
              <Text style={styles.botaoSalvarTexto}>Salvar Ordem de Serviço</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.botaoCancelar} onPress={() => router.back()} disabled={salvando}>
          <Text style={styles.botaoCancelarTexto}>Cancelar</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { backgroundColor: AZUL, paddingHorizontal: 18, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', gap: 14 },
  headerTitulo: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  headerSubtitulo: { color: '#dbeafe', fontSize: 12, marginTop: 4 },
  conteudo: { padding: 15, gap: 14 },
  secao: { backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0' },
  secaoCabecalho: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#eff6ff', paddingHorizontal: 15, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#dbeafe' },
  secaoTitulo: { fontSize: 14, fontWeight: 'bold', color: '#1e3a8a' },
  secaoConteudo: { padding: 15 },
  campo: { marginBottom: 15 },
  label: { color: '#334155', fontSize: 13, fontWeight: '600', marginBottom: 7 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, minHeight: 48, fontSize: 15, color: '#0f172a' },
  textarea: { height: 95, paddingTop: 12 },
  seletor: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seletorTexto: { fontSize: 15, color: '#0f172a', flex: 1 },
  placeholder: { color: '#94a3b8' },
  opcoes: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, marginTop: 5 },
  opcao: { padding: 13, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  opcaoTexto: { color: '#334155', fontSize: 14 },
  opcaoVazia: { color: '#64748b', padding: 13 },
  somenteLeitura: { backgroundColor: '#f1f5f9', borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', padding: 13 },
  somenteLeituraTexto: { color: '#64748b', fontSize: 14 },
  aviso: { marginBottom: 15, padding: 12, borderRadius: 8, backgroundColor: '#fff7ed' },
  avisoTexto: { color: '#9a3412', fontSize: 13 },
  tentar: { color: AZUL, fontWeight: 'bold', marginTop: 8 },
  fotos: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#93c5fd', borderRadius: 10, backgroundColor: '#eff6ff', padding: 20, alignItems: 'center', gap: 8 },
  fotosTitulo: { color: AZUL, fontSize: 15, fontWeight: 'bold' },
  botoesFotos: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  botaoFoto: { flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: AZUL, padding: 11, borderRadius: 8 },
  botaoFotoTexto: { color: '#fff', fontWeight: '600' },
  gradeFotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  fotoItem: { width: 88, height: 88, position: 'relative' },
  miniatura: { width: 88, height: 88, borderRadius: 8 },
  removerFoto: { position: 'absolute', right: 0, top: 0, backgroundColor: '#dc2626', borderRadius: 12, padding: 3 },
  etapa: { textAlign: 'center', color: AZUL, fontWeight: '600' },
  fotosDescricao: { color: '#64748b', fontSize: 12, textAlign: 'center' },
  fotosAviso: { color: '#64748b', fontSize: 11, textAlign: 'center' },
  botaoSalvar: { backgroundColor: '#0d6efd', padding: 16, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9 },
  botaoDesabilitado: { opacity: 0.65 },
  botaoSalvarTexto: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  botaoCancelar: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 15, alignItems: 'center' },
  botaoCancelarTexto: { color: '#475569', fontWeight: '600' },
});
