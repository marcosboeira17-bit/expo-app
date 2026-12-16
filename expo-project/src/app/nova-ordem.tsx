import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Image,
  ActivityIndicator, Platform, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { buscarTecnicos, criarOrdemServico, FalhaConexaoError, MAXIMO_FOTOS_ABERTURA, type CriarOrdemServico } from '../services/ordensServico';
import { marcarOffline } from '../services/dadosOffline';
import { buscarNaFila, excluirDaFila, fotosComoAssets, guardarOrdem, novaChaveEnvio } from '../services/filaOrdens';
import CampoData from '../components/CampoData';
import CampoLocalizacao from '../components/CampoLocalizacao';
import CampoRedeCaixa from '../components/CampoRedeCaixa';
import CampoCabo from '../components/CampoCabo';
import { NENHUM_CABO } from '../constants/cabosOpticos';
import MapinhaNovaOrdem from '../components/MapinhaNovaOrdem';
import CampoReservasCabo, { type PontoReserva } from '../components/CampoReservasCabo';
import { RotuloCampo, ErroCampo, CORES_VALIDACAO } from '../components/RotuloCampo';
import FaixaSemInternet from '../components/FaixaSemInternet';
import { buscarRedesCaixas, chaveBusca, CIDADES_OS, daCidade } from '../services/redesCaixas';
import type { PontoGps } from '../services/localizacao';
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

function Campo({ label, value, onChangeText, placeholder, multiline = false, maxLength, obrigatorio = false, erro }: {
  label: string;
  obrigatorio?: boolean;
  erro?: string;
  value: string;
  onChangeText: (texto: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={styles.campo}>
      <RotuloCampo texto={label} obrigatorio={obrigatorio} />
      <TextInput
        style={[styles.input, multiline && styles.textarea, !!erro && styles.comErro]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        multiline={multiline}
        maxLength={maxLength}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
      <ErroCampo texto={erro} />
    </View>
  );
}

function Seletor({ label, valor, opcoes, onSelecionar, placeholder = 'Selecione...', obrigatorio = false, erro }: {
  label: string;
  obrigatorio?: boolean;
  erro?: string;
  valor: string;
  opcoes: Opcao[];
  onSelecionar: (valor: string) => void;
  placeholder?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const selecionado = opcoes.find(item => item.value === valor);
  return (
    <View style={styles.campo}>
      <RotuloCampo texto={label} obrigatorio={obrigatorio} />
      <TouchableOpacity style={[styles.seletor, !!erro && styles.comErro]} onPress={() => setAberto(!aberto)}>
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
      <ErroCampo texto={erro} />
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

type CampoObrigatorio = 'titulo' | 'tipoServico' | 'localServico' | 'descricao' | 'rede' | 'cabo' | 'fotos';
const NOMES_CAMPOS: Record<CampoObrigatorio, string> = {
  titulo: 'Título',
  tipoServico: 'Tipo do serviço',
  localServico: 'Cidade',
  descricao: 'Descrição',
  rede: 'Rede',
  cabo: 'Cabo solicitado',
  fotos: 'Foto',
};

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
  // fila = chave de uma O.S. guardada sem internet que a pessoa quer corrigir.
  const { fila: chaveFila } = useLocalSearchParams<{ fila?: string }>();
  // Mesma chave em todas as tentativas desta O.S.: se a internet cair no
  // meio do envio e ela for mandada de novo, o servidor não duplica.
  const chaveEnvio = useRef(chaveFila || novaChaveEnvio());
  const [corrigindo, setCorrigindo] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [prioridade, setPrioridade] = useState('0');
  const [tipoServico, setTipoServico] = useState('');
  const [localServico, setLocalServico] = useState('');
  const [descricao, setDescricao] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [rede, setRede] = useState('');
  const [caixa, setCaixa] = useState('');
  // Cabo que o técnico deve usar (obrigatório).
  const [cabo, setCabo] = useState<{ tipo: string; fibras: number | null }>({ tipo: '', fibras: null });
  const [localizacao, setLocalizacao] = useState<PontoGps | null>(null);
  // Reservas de cabo pedidas ao técnico (opcional), marcadas no mapinha.
  const [reservas, setReservas] = useState<PontoReserva[]>([]);
  const [dataEntrega, setDataEntrega] = useState('');
  const [turnoEntrega, setTurnoEntrega] = useState('');
  const [tecnico, setTecnico] = useState('');
  const [tecnicos, setTecnicos] = useState<Opcao[]>([]);
  const [carregandoTecnicos, setCarregandoTecnicos] = useState(true);
  const [erroTecnicos, setErroTecnicos] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // Trava síncrona: dois toques rápidos no Salvar não criam duas O.S.
  // (o estado "salvando" só muda na próxima renderização).
  const enviandoRef = useRef(false);
  const [erros, setErros] = useState<Partial<Record<CampoObrigatorio, string>>>({});
  const [fotos, setFotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [etapa, setEtapa] = useState('');
  const [mensagem, setMensagem] = useState<{
    titulo: string;
    texto: string;
    tipo: 'sucesso' | 'aviso' | 'erro';
    irParaOrdens?: boolean;
  } | null>(null);

  // Corrigir O.S. guardada no celular: preenche o formulário com o que foi salvo.
  useEffect(() => {
    if (!chaveFila) return;
    void buscarNaFila(chaveFila).then(o => {
      if (!o) return;
      const d = o.dados;
      chaveEnvio.current = o.chaveEnvio;
      setCorrigindo(true);
      setTitulo(d.titulo);
      setPrioridade(String(d.prioridade));
      setTipoServico(d.tipoServico === null ? '' : String(d.tipoServico));
      setLocalServico(d.localServico);
      setDescricao(d.descricao);
      setObservacoes(d.observacoes ?? '');
      setRede(d.rede ?? '');
      setCaixa(d.caixa ?? '');
      setDataEntrega(d.dataEntrega ?? '');
      setTurnoEntrega(d.turnoEntrega === null ? '' : String(d.turnoEntrega));
      setTecnico(d.tecnicoResponsavelId === null ? '' : String(d.tecnicoResponsavelId));
      setLocalizacao(d.latitude != null && d.longitude != null
        ? { latitude: d.latitude, longitude: d.longitude, precisao: d.precisaoLocalizacao ?? null }
        : null);
      setCabo({ tipo: d.caboSolicitadoTipo ?? '', fibras: d.caboSolicitadoFibras ?? null });
      setReservas((d.reservasCabo ?? []).map(r => ({ latitude: r.latitude, longitude: r.longitude, anotacao: r.anotacao ?? '' })));
      setFotos(fotosComoAssets(o));
      if (o.mensagem) setMensagem({ titulo: 'O servidor recusou esta O.S.', texto: `${o.mensagem}\n\nCorrija e toque em Salvar.`, tipo: 'aviso' });
    });
  }, [chaveFila]);

  // Caixa escolhida no mapinha: a rede vem da lista de redes/caixas do mapa.
  // Local do serviço = cidade. Trocar a cidade tira rede/caixa de outra cidade.
  async function escolherCidade(cidade: string) {
    setLocalServico(cidade);
    try {
      const dados = await buscarRedesCaixas();
      const r = dados.redes.find(x => chaveBusca(x.nome) === chaveBusca(rede));
      const c = dados.caixas.find(x => chaveBusca(x.nome) === chaveBusca(caixa));
      if (r && !daCidade(r, cidade)) setRede('');
      if (c && !daCidade(c, cidade)) setCaixa('');
    } catch {
      // sem lista: o servidor confere ao salvar
    }
  }

  async function escolherCaixaDoMapa(nome: string) {
    try {
      const dados = await buscarRedesCaixas();
      const c = dados.caixas.find(x => chaveBusca(x.nome) === chaveBusca(nome));
      setCaixa(c?.nome ?? nome);
      setRede(c?.rede ?? '');
      if (c?.rede) limparErro('rede');
      // A cidade acompanha a caixa escolhida no mapa.
      if (c?.cidade) setLocalServico(c.cidade);
    } catch {
      setCaixa(nome);
    }
  }

  // Ao preencher um campo marcado em vermelho, o aviso dele some.
  function limparErro(campo: CampoObrigatorio) {
    setErros(atuais => {
      if (!atuais[campo]) return atuais;
      const novos = { ...atuais };
      delete novos[campo];
      return novos;
    });
  }

  function avisar(titulo: string, texto: string) {
    setMensagem({ titulo, texto, tipo: 'erro' });
  }

  async function selecionarFotos() {
    if (salvando) return;
    try {
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: Math.max(1, MAXIMO_FOTOS_ABERTURA - fotos.length),
      });
      if (!resultado.canceled) {
        setFotos(atuais => [...atuais, ...filtrarFotosValidas(resultado.assets)].slice(0, MAXIMO_FOTOS_ABERTURA));
        limparErro('fotos');
      }
    } catch (erro) {
      avisar('Erro ao selecionar', erro instanceof Error ? erro.message : 'Não foi possível selecionar imagens.');
    }
  }

  async function tirarFoto() {
    if (salvando || fotos.length >= MAXIMO_FOTOS_ABERTURA) return;
    try {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        avisar('Permissão necessária', 'Autorize o acesso à câmera.');
        return;
      }
      const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!resultado.canceled) {
        setFotos(atuais => [...atuais, ...filtrarFotosValidas(resultado.assets)].slice(0, MAXIMO_FOTOS_ABERTURA));
        limparErro('fotos');
      }
    } catch (erro) {
      avisar('Câmera indisponível', erro instanceof Error ? erro.message : 'Não foi possível abrir a câmera.');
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

  // Fotos aceitas pelo servidor: JPG, PNG ou WebP de até 5 MB.
  function filtrarFotosValidas(assets: ImagePicker.ImagePickerAsset[]) {
    const validas = assets.filter(foto => {
      const tipo = foto.mimeType?.toLowerCase();
      return (!tipo || ['image/jpeg', 'image/png', 'image/webp'].includes(tipo)) &&
        (foto.fileSize ?? 0) <= 5 * 1024 * 1024;
    });
    if (validas.length < assets.length) {
      avisar('Foto não aceita', 'Use fotos JPG, PNG ou WebP de até 5 MB cada.');
    }
    return validas;
  }

  async function salvar() {
    if (salvando || enviandoRef.current) return;

    // Campos obrigatórios: ficam em vermelho com o aviso embaixo.
    const faltando: Partial<Record<CampoObrigatorio, string>> = {};
    if (!titulo.trim()) faltando.titulo = 'Informe o título.';
    if (tipoServico === '') faltando.tipoServico = 'Selecione o tipo de serviço.';
    if (!localServico.trim()) faltando.localServico = 'Selecione a cidade.';
    if (!descricao.trim()) faltando.descricao = 'Descreva o problema.';
    if (!rede.trim()) faltando.rede = 'Informe a rede (ou escolha a caixa, que a rede vem junto).';
    if (!cabo.tipo) faltando.cabo = 'Selecione o cabo que o técnico deve usar.';
    else if (cabo.tipo !== NENHUM_CABO && !cabo.fibras) faltando.cabo = 'Selecione a quantidade de fibras do cabo.';
    if (fotos.length < 1) faltando.fotos = 'Anexe pelo menos 1 foto.';
    setErros(faltando);
    const nomes = (Object.keys(faltando) as CampoObrigatorio[]).map(c => NOMES_CAMPOS[c]);
    if (nomes.length > 0) {
      avisar('Preencha os campos obrigatórios',
        `Faltou: ${nomes.join(', ')}.\nOs campos com * são obrigatórios e estão marcados em vermelho.`);
      return;
    }
    if (titulo.trim().length > 100 || rede.trim().length > 100 || caixa.trim().length > 50) {
      avisar('Limite de caracteres', 'Título e rede permitem até 100 caracteres; caixa permite até 50.');
      return;
    }
    if (dataEntrega.trim() && !validarData(dataEntrega.trim())) {
      avisar('Data inválida', 'Informe a data no formato AAAA-MM-DD.');
      return;
    }
    enviandoRef.current = true;

    const dados: CriarOrdemServico = {
      titulo: titulo.trim(),
      localServico: localServico.trim(),
      descricao: descricao.trim(),
      prioridade: Number(prioridade),
      tipoServico: Number(tipoServico),
      observacoes: observacoes.trim(),
      rede: rede.trim(),
      caixa: caixa.trim() || null,
      caboSolicitadoTipo: cabo.tipo,
      caboSolicitadoFibras: cabo.tipo === NENHUM_CABO ? null : cabo.fibras,
      dataEntrega: dataEntrega.trim() || null,
      turnoEntrega: turnoEntrega === '' ? null : Number(turnoEntrega),
      tecnicoResponsavelId: tecnico === '' ? null : Number(tecnico),
      latitude: localizacao?.latitude ?? null,
      longitude: localizacao?.longitude ?? null,
      precisaoLocalizacao: localizacao?.precisao ?? null,
      reservasCabo: reservas.map(p => ({ latitude: p.latitude, longitude: p.longitude, anotacao: p.anotacao.trim() || null })),
    };

    setSalvando(true);
    try {
      // A O.S. e as fotos vão juntas: o servidor só cria a O.S. com foto.
      setEtapa(`Enviando a O.S. com ${fotos.length} foto(s)...`);
      const resultado = await criarOrdemServico({ ...dados, chaveEnvio: chaveEnvio.current }, fotos);
      if (corrigindo) await excluirDaFila(chaveEnvio.current).catch(() => undefined);
      chaveEnvio.current = novaChaveEnvio();

      setMensagem({
        titulo: resultado.repetida ? 'Esta O.S. já tinha sido enviada' : 'Ordem de Serviço cadastrada!',
        texto: resultado.repetida
          ? `A O.S. #${resultado.id} já estava no sistema. Nada foi duplicado.`
          : `A O.S. #${resultado.id} foi salva com sucesso.\n${fotos.length} fotografia(s) enviada(s).`,
        tipo: 'sucesso',
        irParaOrdens: true,
      });
    } catch (erro) {
      if (erro instanceof FalhaConexaoError && Platform.OS !== 'web') {
        // Sem internet: guarda a O.S. e as fotos no celular e envia depois.
        marcarOffline();
        try {
          setEtapa('Sem internet: guardando a O.S. no celular...');
          await guardarOrdem(dados, fotos, chaveEnvio.current);
          chaveEnvio.current = novaChaveEnvio();
          setMensagem({
            titulo: 'O.S. guardada no celular',
            texto: `Sem internet agora. A O.S. e ${fotos.length === 1 ? 'a foto ficaram guardadas' : `as ${fotos.length} fotos ficaram guardadas`} no celular e serão enviadas sozinhas quando a internet voltar.\n\nElas aparecem em Ordens de Serviço como "Aguardando envio".`,
            tipo: 'aviso',
            irParaOrdens: true,
          });
        } catch (erroGuardar) {
          avisar('Não foi possível guardar', erroGuardar instanceof Error ? erroGuardar.message : 'Erro ao guardar a O.S. no celular.');
        }
        return;
      }
      avisar(
        'Erro ao cadastrar',
        erro instanceof Error ? erro.message : 'Não foi possível concluir a operação. Se a conexão caiu, confira a listagem antes de tentar novamente.'
      );
    } finally {
      enviandoRef.current = false;
      setSalvando(false);
      setEtapa('');
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} disabled={salvando}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitulo}>{corrigindo ? 'Corrigir O.S. guardada' : 'Nova Ordem de Serviço'}</Text>
          <Text style={styles.headerSubtitulo}>{corrigindo ? 'Ainda não enviada: está guardada no celular' : 'Cadastre a solicitação de infraestrutura'}</Text>
        </View>
      </View>

      <FaixaSemInternet />

      <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" bottomOffset={24} contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 30 }]}>
        <Text style={styles.obrigatoriosAviso}>Campos com <Text style={styles.asterisco}>*</Text> são obrigatórios.</Text>
        <Secao titulo="Solicitação" icone="document-text-outline">
          <Campo label="Título" obrigatorio erro={erros.titulo} value={titulo} onChangeText={t => { setTitulo(t); limparErro('titulo'); }} placeholder="Título da solicitação" maxLength={100} />
          <Seletor label="Prioridade" obrigatorio valor={prioridade} opcoes={PRIORIDADES} onSelecionar={setPrioridade} />
          <Seletor label="Tipo do serviço" obrigatorio erro={erros.tipoServico} valor={tipoServico} opcoes={TIPOS_SERVICO} onSelecionar={v => { setTipoServico(v); limparErro('tipoServico'); }} placeholder="Selecione o tipo de serviço" />
          <Seletor label="Local do serviço (cidade)" obrigatorio erro={erros.localServico} valor={localServico} opcoes={CIDADES_OS.map(c => ({ label: c, value: c }))} onSelecionar={c => { limparErro('localServico'); void escolherCidade(c); }} placeholder="Selecione a cidade" />
          <Campo label="Descrição do problema" obrigatorio erro={erros.descricao} value={descricao} onChangeText={t => { setDescricao(t); limparErro('descricao'); }} multiline placeholder="Descreva o serviço necessário" />
          <Campo label="Observações / Solicitação" value={observacoes} onChangeText={setObservacoes} multiline />
        </Secao>

        {Platform.OS !== 'web' && (
        <Secao titulo="Mapa: onde você está" icone="map-outline">
          <MapinhaNovaOrdem
            caixa={caixa}
            onEscolherCaixa={nome => void escolherCaixaDoMapa(nome)}
            localizacao={localizacao}
            onUsarLocalizacao={setLocalizacao}
            desabilitado={salvando}
          />
        </Secao>
        )}

        <Secao titulo="Rede e prazo" icone="git-network-outline">
          <CampoRedeCaixa
            rede={rede}
            caixa={caixa}
            cidade={localServico}
            onChange={v => { setRede(v.rede); setCaixa(v.caixa); if (v.rede.trim()) limparErro('rede'); }}
            desabilitado={salvando}
            redeObrigatoria
            erroRede={erros.rede}
          />
          <View style={{ marginBottom: 12 }}>
            <CampoCabo
              rotulo="Cabo solicitado"
              tipo={cabo.tipo}
              fibras={cabo.fibras}
              onChange={v => { setCabo(v); if (v.tipo && (v.tipo === NENHUM_CABO || v.fibras)) limparErro('cabo'); }}
              erro={erros.cabo}
              desabilitado={salvando}
            />
          </View>
          <CampoData valor={dataEntrega} onChange={setDataEntrega} />
          <Seletor label="Turno de entrega" valor={turnoEntrega} opcoes={TURNOS} onSelecionar={setTurnoEntrega} placeholder="Selecione o turno" />
        </Secao>

        {Platform.OS !== 'web' && (!!rede.trim() || reservas.length > 0) && (
          <Secao titulo="Reservas de cabo (opcional)" icone="radio-button-on-outline">
            <CampoReservasCabo modo="solicitar" rede={rede} pontos={reservas} onChange={setReservas} desabilitado={salvando} />
          </Secao>
        )}

        <Secao titulo="Localização no mapa (opcional)" icone="location-outline">
          <CampoLocalizacao valor={localizacao} onChange={setLocalizacao} desabilitado={salvando} />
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
          <View style={[styles.fotos, !!erros.fotos && styles.comErro]}>
            <Ionicons name="camera-outline" size={30} color={AZUL} />
            <Text style={styles.fotosTitulo}>Fotografias ({fotos.length}/{MAXIMO_FOTOS_ABERTURA})<Text style={styles.asterisco}> *</Text></Text>
            <Text style={styles.fotosDescricao}>Obrigatório: pelo menos 1 foto (até {MAXIMO_FOTOS_ABERTURA} imagens).</Text>
            <View style={styles.botoesFotos}>
              <TouchableOpacity style={styles.botaoFoto} onPress={selecionarFotos} disabled={salvando || fotos.length >= MAXIMO_FOTOS_ABERTURA}>
                <Ionicons name="images-outline" size={18} color="#fff" />
                <Text style={styles.botaoFotoTexto}>Galeria</Text>
              </TouchableOpacity>
              {Platform.OS !== 'web' && (
                <TouchableOpacity style={styles.botaoFoto} onPress={tirarFoto} disabled={salvando || fotos.length >= MAXIMO_FOTOS_ABERTURA}>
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
            <ErroCampo texto={erros.fotos} />
            <Text style={styles.fotosAviso}>As fotos são enviadas junto com a O.S. Sem internet, ficam guardadas no celular e vão depois.</Text>
          </View>
        </Secao>
        {!!etapa && <Text style={styles.etapa}>{etapa}</Text>}

        <TouchableOpacity style={[styles.botaoSalvar, salvando && styles.botaoDesabilitado]} onPress={salvar} disabled={salvando}>
          {salvando ? (
            <>
              <ActivityIndicator color="#fff" />
              <Text style={styles.botaoSalvarTexto}>Salvando…</Text>
            </>
          ) : (
            <>
              <Ionicons name="save-outline" size={20} color="#fff" />
              <Text style={styles.botaoSalvarTexto}>Salvar Ordem de Serviço</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.botaoCancelar} onPress={() => router.back()} disabled={salvando}>
          <Text style={styles.botaoCancelarTexto}>Cancelar</Text>
        </TouchableOpacity>
      </KeyboardAwareScrollView>

      <Modal visible={mensagem !== null} transparent animationType="fade" onRequestClose={() => setMensagem(null)}>
        <View style={styles.modalFundo}>
          <View style={styles.modalCartao}>
            <Ionicons
              name={mensagem?.tipo === 'sucesso' ? 'checkmark-circle' : mensagem?.tipo === 'aviso' ? 'alert-circle' : 'close-circle'}
              size={58}
              color={mensagem?.tipo === 'sucesso' ? '#16a34a' : mensagem?.tipo === 'aviso' ? '#d97706' : '#dc2626'}
            />
            <Text style={styles.modalTitulo}>{mensagem?.titulo}</Text>
            <Text style={styles.modalTexto}>{mensagem?.texto}</Text>
            {mensagem?.irParaOrdens && (
              <TouchableOpacity style={styles.modalBotao} onPress={() => { setMensagem(null); router.replace('/ordens'); }}>
                <Text style={styles.modalBotaoTexto}>Ver Ordens de Serviço</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.modalFechar} onPress={() => setMensagem(null)}>
              <Text style={styles.modalFecharTexto}>{mensagem?.irParaOrdens ? 'Permanecer nesta tela' : 'Entendi'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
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
  comErro: { borderColor: CORES_VALIDACAO.borda, backgroundColor: CORES_VALIDACAO.fundo },
  asterisco: { color: '#dc2626', fontSize: 12, fontWeight: '700' },
  obrigatoriosAviso: { color: '#64748b', fontSize: 12, marginBottom: -4 },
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
  modalFundo: { flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCartao: { width: '100%', maxWidth: 430, backgroundColor: '#fff', borderRadius: 18, padding: 24, alignItems: 'center' },
  modalTitulo: { fontSize: 20, fontWeight: 'bold', color: '#0f172a', textAlign: 'center', marginTop: 12 },
  modalTexto: { fontSize: 14, color: '#475569', textAlign: 'center', marginTop: 12, marginBottom: 18, lineHeight: 22 },
  modalBotao: { width: '100%', backgroundColor: AZUL, borderRadius: 10, padding: 14, alignItems: 'center' },
  modalBotaoTexto: { color: '#fff', fontWeight: 'bold' },
  modalBotaoSecundario: { padding: 13, alignItems: 'center' },
  modalBotaoSecundarioTexto: { color: AZUL, fontWeight: 'bold', textAlign: 'center' },
  modalFechar: { padding: 12, alignItems: 'center' },
  modalFecharTexto: { color: '#64748b', fontWeight: '600' },
  botaoCancelarTexto: { color: '#475569', fontWeight: '600' },
});
