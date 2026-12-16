import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GaleriaFotos from '../components/GaleriaFotos';
import LocalizacaoOrdem from '../components/LocalizacaoOrdem';
import FeedbackOrdem from '../components/FeedbackOrdem';
import * as ImagePicker from 'expo-image-picker';
import {
  View,
  Text,
  TextInput,
  Image,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

import CampoRedeCaixa from '../components/CampoRedeCaixa';
import CampoCabo from '../components/CampoCabo';
import CampoReservasCabo, { type PontoReserva } from '../components/CampoReservasCabo';
import { NENHUM_CABO, separarCabo } from '../constants/cabosOpticos';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import FaixaSemInternet from '../components/FaixaSemInternet';

import {
  buscarOrdemPorId,
  iniciarOrdemServico,
  concluirOrdemServico,
  editarOrdemConcluida,
  arquivarOrdemServico,
  marcarPendenciaOrdem,
  excluirOrdemServico,
  TAMANHO_MAXIMO_MOTIVO_EXCLUSAO,
  enviarFotoOrdem,
  type OrdemServico,
  type DadosConclusao,
} from '../services/ordensServico';
import { marcarLidasDaOrdem } from '../services/historicoNotificacoes';
import { useAlteracoesOrdens } from '../services/tempoReal';
import { aoEnviarOrdens, descartarAcao, ehFalhaConexao, enviarFila, guardarAcao, useAcoesFila, usuarioDoLogin, type AcaoNaFila } from '../services/filaOrdens';
import { perfilGuardado } from '../services/auth';
import { formatarDataHora, marcarOffline } from '../services/dadosOffline';

// Iniciar/concluir feitos sem internet e ainda não enviados: a tela mostra
// a O.S. como vai ficar (Em andamento / Concluída), com o aviso de envio.
function aplicarPendentes(base: OrdemServico | null, pendentes: AcaoNaFila[], tecnico: boolean): OrdemServico | null {
  if (!base || pendentes.length === 0) return base;
  const concluir = pendentes.find(a => a.tipo === 'concluir');
  if (concluir) {
    return {
      ...base,
      status: 'Concluida',
      servicoExecutado: concluir.servicoExecutado,
      caboUtilizado: concluir.extras?.caboTipo
        ? (concluir.extras.caboFibras ? `${concluir.extras.caboTipo} · ${concluir.extras.caboFibras} F.O` : concluir.extras.caboTipo)
        : base.caboUtilizado,
      dataConclusao: concluir.criadaEm,
      podeConcluir: false, podeEditar: false, podeArquivar: false,
      podeMarcarPendencia: false, podeExcluir: false, podeAlterarLocalizacao: false,
    };
  }
  if (base.status === 'Nova') {
    return { ...base, status: 'EmAndamento', podeConcluir: tecnico, podeExcluir: false };
  }
  return base;
}

const AZUL = '#0d47a1';

function formatarData(data: string | null) {
  if (!data) return 'Não informada';
  // SQL Server retorna datas de O.S. sem offset. São horários civis,
  // então não os reinterpretamos no fuso do aparelho.
  const civil = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(data);
  if (civil) return `${civil[3]}/${civil[2]}/${civil[1]} às ${civil[4]}:${civil[5]}`;
  const valor = new Date(data);
  if (Number.isNaN(valor.getTime())) return 'Data inválida';
  return valor.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

function nomeStatus(status: string) {
  switch (status) {
    case 'Nova': return 'Nova';
    case 'EmAndamento': return 'Em andamento';
    case 'Concluida': return 'Concluída';
    case 'Pendente': return 'Pendente';
    case 'Arquivada': return 'Arquivada';
    default: return status;
  }
}

function Campo({ titulo, valor }: {
  titulo: string;
  valor?: string | number | null;
}) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{titulo}</Text>
      <Text style={styles.valor}>
        {valor === null || valor === undefined || valor === ''
          ? 'Não informado' : String(valor)}
      </Text>
    </View>
  );
}

export default function OrdemDetalhesScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [ordemBase, setOrdem] = useState<OrdemServico | null>(null);
  const acoesFila = useAcoesFila();
  const pendentes = useMemo(
    () => acoesFila.filter(a => ordemBase && a.ordemId === ordemBase.id),
    [acoesFila, ordemBase]
  );
  // Técnico (perfil guardado do último login), para concluir sem internet.
  const [souTecnico, setSouTecnico] = useState(false);
  useEffect(() => {
    void Promise.all([perfilGuardado(), usuarioDoLogin()]).then(([perfil, id]) => {
      setSouTecnico(!!perfil && perfil.id === id && perfil.funcao === 'Tecnico');
    });
  }, []);
  const ordem = useMemo(() => aplicarPendentes(ordemBase, pendentes, souTecnico), [ordemBase, pendentes, souTecnico]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [erroInicio, setErroInicio] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [servicoExecutado, setServicoExecutado] = useState('');
  // Fechamento: cabo utilizado (obrigatório) e reservas deixadas (opcional).
  const [cabo, setCabo] = useState<{ tipo: string; fibras: number | null }>({ tipo: '', fibras: null });
  const [erroCabo, setErroCabo] = useState<string | null>(null);
  const [reservasColocadas, setReservasColocadas] = useState<PontoReserva[]>([]);
  const [confirmandoConclusao, setConfirmandoConclusao] = useState(false);
  const [concluindo, setConcluindo] = useState(false);
  const [fotosFechamento, setFotosFechamento] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [selecionandoFotos, setSelecionandoFotos] = useState(false);
  const [progressoFotos, setProgressoFotos] = useState<string | null>(null);
  const [versaoGaleria, setVersaoGaleria] = useState(0);
  const [versaoFeedback, setVersaoFeedback] = useState(0);
  const selecaoEmCurso = useRef(false);

  // Edição da O.S. concluída (técnico executor, até 24h após concluir).
  const [editando, setEditando] = useState(false);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [servicoEdicao, setServicoEdicao] = useState('');
  const [redeEdicao, setRedeEdicao] = useState('');
  const [caixaEdicao, setCaixaEdicao] = useState('');
  const [erroEdicao, setErroEdicao] = useState<string | null>(null);

  // Revisão do projetista na O.S. concluída: arquivar ou devolver como pendente.
  const [revisao, setRevisao] = useState<'arquivar' | 'pendencia' | null>(null);
  const [observacaoPendencia, setObservacaoPendencia] = useState('');
  const [salvandoRevisao, setSalvandoRevisao] = useState(false);
  const [erroRevisao, setErroRevisao] = useState<string | null>(null);

  // Exclusão pela pessoa que criou a O.S. (criada errada), com motivo.
  const [excluindo, setExcluindo] = useState(false);
  const [motivoExclusao, setMotivoExclusao] = useState('');
  const [salvandoExclusao, setSalvandoExclusao] = useState(false);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);

  // O que estava guardado foi enviado: busca a O.S. atualizada no servidor.
  useEffect(() => aoEnviarOrdens(() => setTentativa(v => v + 1)), []);

  // Evita envios duplicados e respostas de uma tela que já perdeu o foco.
  const sessaoTela = useRef(0);
  const operacao = useRef<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      sessaoTela.current += 1;
      const sessao = sessaoTela.current;

      async function carregar() {
        setCarregando(true);
        setErro(null);
        setOrdem(null);
        setConfirmando(false);
        setSucesso(null);
        setErroInicio(null);
        setIniciando(false);
        setConcluindo(false);
        setConfirmandoConclusao(false);
        setServicoExecutado('');
        setFotosFechamento([]);
        setProgressoFotos(null);
        setSelecionandoFotos(false);
        setEditando(false);
        setSalvandoEdicao(false);
        setErroEdicao(null);
        setRevisao(null);
        setObservacaoPendencia('');
        setSalvandoRevisao(false);
        setErroRevisao(null);
        setExcluindo(false);
        setMotivoExclusao('');
        setSalvandoExclusao(false);
        setErroExclusao(null);

        try {
          const numero = Number(id);
          if (!Number.isInteger(numero) || numero <= 0) {
            throw new Error('Número da ordem inválido.');
          }
          const dados = await buscarOrdemPorId(numero);
          // Abriu a O.S.: o aviso dela sai dos não lidos (falha aqui não atrapalha).
          void marcarLidasDaOrdem(numero).catch(() => undefined);
          if (ativo) {
            setOrdem(dados);
            setServicoExecutado(dados.servicoExecutado ?? '');
            // Fechamento já vem com o cabo que o operador pediu (o técnico pode trocar).
            setCabo(separarCabo(dados.caboUtilizado ?? dados.caboSolicitado));
          }
        } catch (e) {
          if (ativo) {
            setErro(e instanceof Error ? e.message : 'Erro ao consultar a ordem.');
          }
        } finally {
          if (ativo) setCarregando(false);
        }
      }

      void carregar();
      return () => {
        ativo = false;
        if (sessaoTela.current === sessao) sessaoTela.current += 1;
      };
    }, [id, tentativa])
  );

  // Alguém alterou esta O.S. (web ou app): atualiza os dados na tela.
  // Só troca a O.S. exibida; o que a pessoa está digitando (conclusão,
  // edição, pendência, feedback) e as fotos escolhidas continuam.
  useAlteracoesOrdens((alteracao) => {
    const numero = Number(id);
    if (!Number.isInteger(numero) || numero <= 0) return;
    if (alteracao && alteracao.ordemServicoId !== numero) return;
    // Envio meu em andamento: a própria resposta atualiza a tela.
    if (operacao.current !== null) return;

    const sessao = sessaoTela.current;
    void buscarOrdemPorId(numero)
      .then((dados) => { if (sessaoTela.current === sessao) setOrdem(dados); })
      .catch(() => undefined);
    if (!alteracao || alteracao.tipo === 'foto' || alteracao.tipo === 'concluida' || alteracao.tipo === 'editada') {
      setVersaoGaleria((v) => v + 1);
    }
    if (!alteracao || alteracao.tipo === 'feedback') setVersaoFeedback((v) => v + 1);
  });

  function solicitarInicio() {
    if (!ordem || ordem.status !== 'Nova' || iniciando) return;
    setErroInicio(null);
    setSucesso(null);
    setConfirmando(true);
  }

  async function confirmarInicio() {
    if (!ordem || ordem.status !== 'Nova' || operacao.current !== null) return;

    const ordemId = ordem.id;
    const sessao = sessaoTela.current;
    operacao.current = sessao;
    setConfirmando(false);
    setIniciando(true);
    setErroInicio(null);
    setSucesso(null);

    try {
      if (pendentes.length > 0) throw new TypeError('Network request failed');
      const resultado = await iniciarOrdemServico(ordemId);
      if (sessaoTela.current !== sessao) return;

      // Atualiza a tela somente após a confirmação da API.
      setOrdem(anterior => anterior?.id === ordemId
        ? { ...anterior, status: resultado.status, podeConcluir: resultado.podeConcluir }
        : anterior);
      setSucesso(resultado.mensagem);
    } catch (e) {
      if (ehFalhaConexao(e) && Platform.OS !== 'web' && ordem) {
        // Sem internet: guarda o início no celular e envia quando a conexão voltar.
        marcarOffline();
        try {
          await guardarAcao('iniciar', ordem);
          if (sessaoTela.current === sessao) {
            setSucesso('Sem internet: o início ficou guardado no celular e vai ser enviado sozinho quando a conexão voltar.');
          }
        } catch (erroGuardar) {
          if (sessaoTela.current === sessao) setErroInicio(erroGuardar instanceof Error ? erroGuardar.message : 'Não foi possível guardar o início.');
        }
      } else if (sessaoTela.current === sessao) {
        setErroInicio(e instanceof Error ? e.message : 'Não foi possível iniciar a O.S.');
      }
    } finally {
      if (operacao.current === sessao) operacao.current = null;
      if (sessaoTela.current === sessao) setIniciando(false);
    }
  }

  async function selecionarFotos(camera = false) {
    if (!ordem || (ordem.status !== 'EmAndamento' && ordem.status !== 'Pendente') || !ordem.podeConcluir ||
        operacao.current !== null || selecaoEmCurso.current || confirmandoConclusao) return;
    const vagas = 5 - fotosFechamento.length;
    if (vagas <= 0) {
      setErroInicio('Selecione no máximo 5 fotos por fechamento.');
      return;
    }
    const sessao = sessaoTela.current;
    selecaoEmCurso.current = true;
    setSelecionandoFotos(true);
    setErroInicio(null);
    try {
      if (camera && Platform.OS !== 'web') {
        const permissao = await ImagePicker.requestCameraPermissionsAsync();
        if (!permissao.granted) throw new Error('Permita o acesso à câmera nas configurações do aparelho.');
      }
      const resultado = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: true, selectionLimit: vagas,
          });
      if (sessaoTela.current !== sessao || resultado.canceled) return;
      const validas: ImagePicker.ImagePickerAsset[] = [];
      const erros: string[] = [];
      for (const foto of resultado.assets.slice(0, vagas)) {
        const tipo = foto.mimeType?.toLowerCase();
        if (tipo && !['image/jpeg', 'image/png', 'image/webp'].includes(tipo)) {
          erros.push('Use fotos JPG, PNG ou WebP.');
          continue;
        }
        if ((foto.fileSize ?? 0) > 5 * 1024 * 1024) {
          erros.push('Cada foto deve ter até 5 MB.');
          continue;
        }
        validas.push(foto);
      }
      setFotosFechamento(anteriores => {
        const novas = [...anteriores];
        for (const foto of validas) {
          if (novas.length < 5 && !novas.some(f => f.uri === foto.uri)) novas.push(foto);
        }
        return novas;
      });
      if (erros.length) setErroInicio([...new Set(erros)].join(' '));
    } catch (e) {
      if (sessaoTela.current === sessao) setErroInicio(e instanceof Error ? e.message : 'Não foi possível selecionar a foto.');
    } finally {
      selecaoEmCurso.current = false;
      if (sessaoTela.current === sessao) setSelecionandoFotos(false);
    }
  }

  function abrirEdicao() {
    if (!ordem?.podeEditar) return;
    setServicoEdicao(ordem.servicoExecutado ?? '');
    setRedeEdicao(ordem.rede ?? '');
    setCaixaEdicao(ordem.caixa ?? '');
    setErroEdicao(null);
    setSucesso(null);
    setEditando(true);
  }

  async function salvarEdicao() {
    if (!ordem?.podeEditar || operacao.current !== null) return;
    const servico = servicoEdicao.trim();
    if (!servico) {
      setErroEdicao('Informe o serviço executado.');
      return;
    }
    if (!redeEdicao.trim()) {
      setErroEdicao('Informe a rede (ou escolha a caixa, que a rede vem junto).');
      return;
    }
    const ordemId = ordem.id;
    const sessao = sessaoTela.current;
    operacao.current = sessao;
    setSalvandoEdicao(true);
    setErroEdicao(null);
    try {
      const resultado = await editarOrdemConcluida(ordemId, {
        servicoExecutado: servico,
        rede: redeEdicao.trim(),
        caixa: caixaEdicao.trim() || null,
      });
      if (sessaoTela.current !== sessao) return;
      setOrdem(anterior => anterior?.id === ordemId ? {
        ...anterior,
        servicoExecutado: resultado.servicoExecutado,
        rede: resultado.rede,
        caixa: resultado.caixa,
      } : anterior);
      setEditando(false);
      setSucesso(resultado.mensagem);
    } catch (e) {
      if (sessaoTela.current !== sessao) return;
      setErroEdicao(e instanceof Error ? e.message : 'Não foi possível salvar a edição.');
    } finally {
      if (operacao.current === sessao) operacao.current = null;
      if (sessaoTela.current === sessao) setSalvandoEdicao(false);
    }
  }

  async function confirmarExclusao() {
    if (!ordem || ordem.podeExcluir !== true || operacao.current !== null) return;
    const texto = motivoExclusao.trim();
    if (!texto) {
      setErroExclusao('Informe o motivo da exclusão.');
      return;
    }
    const ordemId = ordem.id;
    const sessao = sessaoTela.current;
    operacao.current = sessao;
    setSalvandoExclusao(true);
    setErroExclusao(null);
    setSucesso(null);
    try {
      const resultado = await excluirOrdemServico(ordemId, texto);
      if (sessaoTela.current !== sessao) return;
      setOrdem(anterior => anterior?.id === ordemId ? {
        ...anterior,
        status: resultado.status,
        excluida: true,
        dataExclusao: resultado.dataExclusao,
        dataArquivamento: resultado.dataExclusao,
        motivoExclusao: resultado.motivoExclusao,
        usuarioExclusaoNome: anterior.operadorNome ?? null,
        podeExcluir: false,
        podeAvaliar: false,
        podeConcluir: false,
        podeAlterarLocalizacao: false,
      } : anterior);
      setExcluindo(false);
      setMotivoExclusao('');
      setSucesso(resultado.mensagem);
    } catch (e) {
      if (sessaoTela.current === sessao) {
        setErroExclusao(e instanceof Error ? e.message : 'Não foi possível excluir a O.S.');
      }
    } finally {
      if (operacao.current === sessao) operacao.current = null;
      if (sessaoTela.current === sessao) setSalvandoExclusao(false);
    }
  }

  async function confirmarRevisao() {
    if (!ordem || ordem.status !== 'Concluida' || !revisao || operacao.current !== null) return;
    const acao = revisao;
    const texto = observacaoPendencia.trim();
    if (acao === 'pendencia' && !texto) {
      setErroRevisao('Descreva o que faltou ou foi mal executado.');
      return;
    }
    const ordemId = ordem.id;
    const sessao = sessaoTela.current;
    operacao.current = sessao;
    setSalvandoRevisao(true);
    setErroRevisao(null);
    setSucesso(null);
    try {
      if (acao === 'arquivar') {
        const resultado = await arquivarOrdemServico(ordemId);
        if (sessaoTela.current !== sessao) return;
        setOrdem(anterior => anterior?.id === ordemId ? {
          ...anterior,
          status: resultado.status,
          dataArquivamento: resultado.dataArquivamento,
          podeArquivar: false,
          podeMarcarPendencia: false,
        } : anterior);
        setSucesso(`${resultado.mensagem} Agora todos podem dar feedback.`);
      } else {
        const resultado = await marcarPendenciaOrdem(ordemId, texto);
        if (sessaoTela.current !== sessao) return;
        setOrdem(anterior => anterior?.id === ordemId ? {
          ...anterior,
          status: resultado.status,
          observacaoPendencia: resultado.observacaoPendencia,
          dataPendencia: resultado.dataPendencia,
          podeArquivar: false,
          podeMarcarPendencia: false,
          podeAvaliar: false,
          podeEditar: false,
        } : anterior);
        setSucesso(resultado.mensagem);
      }
      setRevisao(null);
      setObservacaoPendencia('');
    } catch (e) {
      if (sessaoTela.current === sessao) {
        setErroRevisao(e instanceof Error ? e.message : 'Não foi possível salvar a revisão.');
      }
    } finally {
      if (operacao.current === sessao) operacao.current = null;
      if (sessaoTela.current === sessao) setSalvandoRevisao(false);
    }
  }

  // Mínimo de fotos do serviço: as já enviadas por técnicos + as selecionadas.
  function fotosFaltandoParaConcluir() {
    const minimo = ordem?.minimoFotosConclusao ?? 2;
    return Math.max(0, minimo - (ordem?.fotosServico ?? 0) - fotosFechamento.length);
  }

  function solicitarConclusao() {
    if (!ordem || (ordem.status !== 'EmAndamento' && ordem.status !== 'Pendente') || !ordem.podeConcluir || operacao.current !== null || selecaoEmCurso.current) return;
    setSucesso(null);
    setErroInicio(null);
    if (!servicoExecutado.trim()) {
      setErroInicio('Descreva o serviço executado antes de concluir a O.S.');
      return;
    }
    if (!cabo.tipo || (cabo.tipo !== NENHUM_CABO && !cabo.fibras)) {
      const msg = !cabo.tipo ? 'Selecione o cabo utilizado.' : 'Selecione a quantidade de fibras do cabo.';
      setErroCabo(msg);
      setErroInicio(msg);
      return;
    }
    setErroCabo(null);
    const faltam = fotosFaltandoParaConcluir();
    if (faltam > 0) {
      setErroInicio(faltam === 1
        ? 'Falta 1 foto do serviço: para concluir a O.S. são necessárias no mínimo 2 fotos.'
        : `Faltam ${faltam} fotos do serviço: para concluir a O.S. são necessárias no mínimo 2 fotos.`);
      return;
    }
    setConfirmandoConclusao(true);
  }

  async function confirmarConclusao() {
    if (!ordem || (ordem.status !== 'EmAndamento' && ordem.status !== 'Pendente') || !ordem.podeConcluir || operacao.current !== null || selecaoEmCurso.current) return;
    const descricao = servicoExecutado.trim();
    if (!descricao) {
      setConfirmandoConclusao(false);
      setErroInicio('Informe o serviço executado.');
      return;
    }
    const ordemId = ordem.id;
    const sessao = sessaoTela.current;
    operacao.current = sessao;
    setConfirmandoConclusao(false);
    setConcluindo(true);
    setErroInicio(null);
    setSucesso(null);
    // Cabo utilizado e reservas colocadas (vão junto também quando fica guardado no celular).
    const extrasConclusao: DadosConclusao = {
      caboTipo: cabo.tipo,
      caboFibras: cabo.tipo === NENHUM_CABO ? null : cabo.fibras,
      reservasCabo: reservasColocadas.map(p => ({ latitude: p.latitude, longitude: p.longitude, anotacao: p.anotacao.trim() || null })),
    };
    // Fotos que ainda não foram para o servidor (se cair a internet, vão para o celular).
    let fotosRestantes = [...fotosFechamento];
    try {
      // Início ainda guardado no celular: a conclusão vai junto, depois dele.
      if (pendentes.length > 0) throw new TypeError('Network request failed');
      // Cada foto confirmada é removida da fila de pendências. Se algum
      // envio falhar, a O.S. não é concluída e as restantes ficam na fila.
      for (let i = 0; i < fotosFechamento.length; i++) {
        if (sessaoTela.current !== sessao) return;
        const foto = fotosFechamento[i];
        setProgressoFotos(`Enviando foto ${i + 1} de ${fotosFechamento.length}...`);
        try {
          await enviarFotoOrdem(ordemId, foto);
          fotosRestantes = fotosRestantes.filter(item => item !== foto);
        } catch (e) {
          if (ehFalhaConexao(e)) throw e;
          const detalhe = e instanceof Error ? e.message : 'Falha no envio.';
          throw new Error(`Foto ${i + 1}: ${detalhe} A O.S. não foi concluída. Confira a galeria e tente novamente.`);
        }
        if (sessaoTela.current !== sessao) return;
        setFotosFechamento(anteriores => anteriores.filter(item => item !== foto));
        setOrdem(anterior => anterior?.id === ordemId
          ? { ...anterior, fotosServico: (anterior.fotosServico ?? 0) + 1 }
          : anterior);
        setVersaoGaleria(v => v + 1);
      }
      if (sessaoTela.current !== sessao) return;
      setProgressoFotos('Registrando conclusão...');
      const resultado = await concluirOrdemServico(ordemId, descricao, {
        ...extrasConclusao,
      });
      if (sessaoTela.current !== sessao) return;
      setOrdem(anterior => anterior?.id === ordemId ? {
        ...anterior,
        status: resultado.status,
        servicoExecutado: resultado.servicoExecutado,
        caboUtilizado: resultado.caboUtilizado ?? null,
        reservasCabo: [
          ...(anterior.reservasCabo ?? []).filter(rv => rv.tipo === 'solicitada'),
          ...reservasColocadas.map((p, i) => ({ id: -1 - i, tipo: 'colocada' as const, latitude: p.latitude, longitude: p.longitude, anotacao: p.anotacao || null })),
        ],
        tecnicoExecutorId: resultado.tecnicoExecutorId,
        tecnicoExecutorNome: resultado.tecnicoExecutorNome,
        dataConclusao: resultado.dataConclusao,
        podeConcluir: resultado.podeConcluir,
      } : anterior);
      setReservasColocadas([]);
      setServicoExecutado(resultado.servicoExecutado);
      setSucesso(resultado.mensagem);
    } catch (e) {
      if (ehFalhaConexao(e) && Platform.OS !== 'web' && ordem) {
        // Sem internet: guarda a conclusão e as fotos que faltam no celular.
        marcarOffline();
        try {
          setProgressoFotos('Sem internet: guardando no celular...');
          await guardarAcao('concluir', ordem, descricao, fotosRestantes, extrasConclusao);
          if (sessaoTela.current === sessao) {
            setFotosFechamento([]);
            setSucesso(`Sem internet: a conclusão${fotosRestantes.length ? ` e ${fotosRestantes.length === 1 ? 'a foto' : `as ${fotosRestantes.length} fotos`}` : ''} ficaram guardadas no celular e vão ser enviadas sozinhas quando a conexão voltar.`);
          }
        } catch (erroGuardar) {
          if (sessaoTela.current === sessao) setErroInicio(erroGuardar instanceof Error ? erroGuardar.message : 'Não foi possível guardar a conclusão.');
        }
      } else if (sessaoTela.current === sessao) {
        setErroInicio(e instanceof Error ? e.message : 'Não foi possível concluir a O.S.');
      }
    } finally {
      if (operacao.current === sessao) operacao.current = null;
      if (sessaoTela.current === sessao) {
        setConcluindo(false);
        setProgressoFotos(null);
      }
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.voltar, (iniciando || concluindo || salvandoRevisao) && styles.desabilitado]}
          disabled={iniciando || concluindo || salvandoRevisao}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitulo}>Detalhes da O.S.</Text>
          <Text style={styles.headerSubtitulo}>Ordem de serviço #{id}</Text>
        </View>
      </View>
      <FaixaSemInternet />

      {carregando ? (
        <View style={styles.centro}>
          <ActivityIndicator size="large" color={AZUL} />
          <Text style={styles.info}>Carregando ordem de serviço...</Text>
        </View>
      ) : erro ? (
        <View style={styles.centro}>
          <Ionicons name="alert-circle-outline" size={42} color="#dc2626" />
          <Text style={styles.erro}>{erro}</Text>
          <TouchableOpacity style={styles.botaoVoltar} onPress={() => setTentativa(v => v + 1)}>
            <Text style={styles.botaoTexto}>Tentar novamente</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.botaoVoltar} onPress={() => router.back()}>
            <Text style={styles.botaoTexto}>Voltar para a lista</Text>
          </TouchableOpacity>
        </View>
      ) : ordem ? (
        <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" bottomOffset={24} contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 30 }]}>
          {/* IDENTIFICAÇÃO E STATUS */}
          <View style={styles.card}>
            <Text style={styles.numero}>ORDEM DE SERVIÇO #{ordem.id}</Text>
            <Text style={styles.titulo}>{ordem.titulo}</Text>
            <View style={styles.statusContainer}>
              <Ionicons name="ellipse" size={12} color={
                ordem.status === 'Concluida' ? '#16a34a' :
                ordem.status === 'EmAndamento' ? '#f59e0b' :
                ordem.status === 'Pendente' ? '#dc2626' :
                ordem.status === 'Arquivada' ? '#64748b' : '#2563eb'
              } />
              <Text style={styles.statusTexto}>{nomeStatus(ordem.status)}</Text>
              {ordem.excluida === true && (
                <View style={styles.seloExcluida}>
                  <Ionicons name="trash-outline" size={13} color="#9b2c2c" />
                  <Text style={styles.seloExcluidaTexto}>Excluída</Text>
                </View>
              )}
            </View>

            {/* O.S. EXCLUÍDA — quem excluiu, quando e o motivo */}
            {ordem.excluida === true && (
              <View style={styles.avisoExcluida}>
                <Text style={styles.avisoExcluidaTitulo}>
                  Excluída por {ordem.usuarioExclusaoNome || 'quem criou'} em {formatarData(ordem.dataExclusao ?? null)}
                </Text>
                <Text style={styles.avisoExcluidaTexto}>Motivo: {ordem.motivoExclusao || '-'}</Text>
                <Text style={styles.avisoExcluidaNota}>
                  Foi criada errada: fica nas arquivadas só para histórico e não recebe feedback.
                </Text>
              </View>
            )}

            {/* FEITO SEM INTERNET, AINDA NÃO ENVIADO */}
            {pendentes.map(acao => (
              <View key={acao.chave} style={[styles.pendenteEnvio, acao.situacao === 'erro' && styles.pendenteEnvioErro]}>
                <Ionicons name={acao.situacao === 'erro' ? 'alert-circle' : 'cloud-upload-outline'} size={20} color={acao.situacao === 'erro' ? '#b91c1c' : '#b45309'} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pendenteEnvioTitulo, acao.situacao === 'erro' && { color: '#b91c1c' }]}>
                    {acao.situacao === 'erro'
                      ? (acao.tipo === 'iniciar' ? 'O servidor recusou o início' : 'O servidor recusou a conclusão')
                      : acao.situacao === 'enviando'
                        ? 'Enviando...'
                        : (acao.tipo === 'iniciar' ? 'Início aguardando envio' : 'Conclusão aguardando envio')}
                  </Text>
                  <Text style={styles.pendenteEnvioTexto}>
                    {acao.situacao === 'erro' && acao.mensagem
                      ? acao.mensagem
                      : `Feito sem internet ${formatarDataHora(acao.criadaEm)}${acao.fotos.length ? ` · ${acao.fotos.filter(f => !f.enviada).length} foto(s) guardada(s)` : ''}. Vai sozinho quando a conexão voltar.`}
                  </Text>
                  <View style={styles.pendenteEnvioBotoes}>
                    <TouchableOpacity disabled={acao.situacao === 'enviando'} onPress={() => {
                      void enviarFila(true).then(() => setTentativa(v => v + 1));
                    }}>
                      <Text style={styles.atualizarTexto}>Enviar agora</Text>
                    </TouchableOpacity>
                    {acao.situacao === 'erro' && (
                      <TouchableOpacity onPress={() => {
                        void descartarAcao(acao.chave).catch(() => undefined).then(() => setTentativa(v => v + 1));
                      }}>
                        <Text style={[styles.atualizarTexto, { color: '#b91c1c' }]}>Descartar</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            ))}

            {/* INICIAR ORDEM DE SERVIÇO */}
            {ordem.status === 'Nova' && (
              <>
                {!confirmando ? (
                  <TouchableOpacity
                    style={[styles.botaoIniciar, iniciando && styles.desabilitado]}
                    onPress={solicitarInicio}
                    disabled={iniciando}
                    accessibilityRole="button"
                  >
                    {iniciando ? <ActivityIndicator color="#fff" /> :
                      <Ionicons name="play-circle-outline" size={24} color="#fff" />}
                    <Text style={styles.botaoTexto}>
                      {iniciando ? 'Iniciando O.S...' : 'Iniciar O.S.'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.confirmacao}>
                    <Text style={styles.confirmacaoTitulo}>Iniciar ordem de serviço?</Text>
                    <Text style={styles.confirmacaoTexto}>
                      O status será alterado para Em andamento no sistema.
                    </Text>
                    <View style={styles.acoesConfirmacao}>
                      <TouchableOpacity style={styles.botaoCancelar} onPress={() => setConfirmando(false)}>
                        <Text style={styles.cancelarTexto}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.botaoIniciar, styles.botaoConfirmar]} onPress={() => void confirmarInicio()}>
                        <Text style={styles.botaoTexto}>Confirmar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </>
            )}

            {/* EXCLUIR O.S. CRIADA ERRADA — só quem criou, enquanto Nova */}
            {ordem.status === 'Nova' && ordem.podeExcluir === true && (
              !excluindo ? (
                <TouchableOpacity
                  style={styles.botaoExcluir}
                  onPress={() => { setErroExclusao(null); setSucesso(null); setExcluindo(true); }}
                  disabled={iniciando}
                  accessibilityRole="button">
                  <Ionicons name="trash-outline" size={20} color="#b91c1c" />
                  <Text style={styles.botaoExcluirTexto}>Excluir O.S.</Text>
                </TouchableOpacity>
              ) : (
                <View style={[styles.confirmacao, styles.confirmacaoExcluir]}>
                  <Text style={[styles.confirmacaoTitulo, { color: '#9b2c2c' }]}>Excluir esta O.S.?</Text>
                  <Text style={styles.confirmacaoTexto}>
                    Ela não é apagada: vai para as arquivadas com o selo Excluída e o motivo, visível para todos. Informe o motivo (obrigatório).
                  </Text>
                  <TextInput
                    style={styles.campoServico}
                    value={motivoExclusao}
                    onChangeText={setMotivoExclusao}
                    placeholder="Ex.: aberta em duplicidade, endereço errado..."
                    placeholderTextColor="#64748b"
                    multiline
                    maxLength={TAMANHO_MAXIMO_MOTIVO_EXCLUSAO}
                    editable={!salvandoExclusao}
                    accessibilityLabel="Motivo da exclusão"
                  />
                  {erroExclusao && <Text style={[styles.erroInicioTexto, { marginTop: 12 }]}>{erroExclusao}</Text>}
                  <View style={styles.acoesConfirmacao}>
                    <TouchableOpacity
                      style={styles.botaoCancelar}
                      disabled={salvandoExclusao}
                      onPress={() => { setExcluindo(false); setErroExclusao(null); }}>
                      <Text style={styles.cancelarTexto}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.botaoIniciar, styles.botaoConfirmar, styles.botaoPendencia,
                        salvandoExclusao && styles.desabilitado]}
                      disabled={salvandoExclusao}
                      onPress={() => void confirmarExclusao()}>
                      {salvandoExclusao ? <ActivityIndicator color="#fff" /> :
                        <Text style={styles.botaoTexto}>Excluir</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              )
            )}

            {/* EDITAR O.S. CONCLUÍDA — técnico que concluiu, até 24h depois */}
            {ordem.status === 'Concluida' && ordem.podeEditar === true && (
              <View style={styles.fechamento}>
                <Text style={styles.confirmacaoTitulo}>Editar O.S. concluída</Text>
                <Text style={styles.confirmacaoTexto}>
                  Você pode editar o serviço executado, a rede e a caixa até {formatarData(ordem.prazoEdicao ?? null)}.
                </Text>
                {!editando ? (
                  <TouchableOpacity
                    style={styles.botaoIniciar}
                    onPress={abrirEdicao}
                    accessibilityRole="button"
                  >
                    <Ionicons name="create-outline" size={22} color="#fff" />
                    <Text style={styles.botaoTexto}>Editar O.S.</Text>
                  </TouchableOpacity>
                ) : (
                  <View>
                    <Text style={styles.fotosTitulo}>Serviço executado<Text style={styles.asterisco}> *</Text></Text>
                    <TextInput
                      style={styles.campoServico}
                      value={servicoEdicao}
                      onChangeText={setServicoEdicao}
                      multiline
                      editable={!salvandoEdicao}
                      accessibilityLabel="Serviço executado"
                    />
                    <View style={{ marginTop: 12 }}>
                      <CampoRedeCaixa
                        rede={redeEdicao}
                        caixa={caixaEdicao}
                        cidade={ordem.localServico || undefined}
                        onChange={v => { setRedeEdicao(v.rede); setCaixaEdicao(v.caixa); }}
                        desabilitado={salvandoEdicao}
                        redeObrigatoria
                      />
                    </View>
                    {erroEdicao && <Text style={[styles.erroInicioTexto, { marginTop: 12 }]}>{erroEdicao}</Text>}
                    <View style={styles.acoesConfirmacao}>
                      <TouchableOpacity
                        style={styles.botaoCancelar}
                        disabled={salvandoEdicao}
                        onPress={() => { setEditando(false); setErroEdicao(null); }}>
                        <Text style={styles.cancelarTexto}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.botaoIniciar, styles.botaoConfirmar, salvandoEdicao && styles.desabilitado]}
                        disabled={salvandoEdicao}
                        onPress={() => void salvarEdicao()}>
                        {salvandoEdicao && <ActivityIndicator color="#fff" />}
                        <Text style={styles.botaoTexto}>{salvandoEdicao ? 'Salvando…' : 'Salvar'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* REVISÃO DO PROJETISTA — O.S. concluída: arquivar ou marcar pendência */}
            {ordem.status === 'Concluida' && (ordem.podeArquivar === true || ordem.podeMarcarPendencia === true) && (
              <View style={styles.fechamento}>
                <Text style={styles.confirmacaoTitulo}>Revisão do projetista</Text>
                <Text style={styles.confirmacaoTexto}>
                  Confira o serviço. Se estiver correto, arquive a O.S. Se ficou mal executado, marque como pendente e ela volta para o técnico.
                </Text>
                {revisao === null ? (
                  <View style={styles.acoesConfirmacao}>
                    {ordem.podeArquivar === true && (
                      <TouchableOpacity
                        style={[styles.botaoIniciar, styles.botaoConfirmar, styles.botaoArquivar]}
                        onPress={() => { setErroRevisao(null); setSucesso(null); setRevisao('arquivar'); }}
                        accessibilityRole="button">
                        <Ionicons name="archive-outline" size={20} color="#fff" />
                        <Text style={styles.botaoTexto}>Arquivar</Text>
                      </TouchableOpacity>
                    )}
                    {ordem.podeMarcarPendencia === true && (
                      <TouchableOpacity
                        style={[styles.botaoIniciar, styles.botaoConfirmar, styles.botaoPendencia]}
                        onPress={() => { setErroRevisao(null); setSucesso(null); setRevisao('pendencia'); }}
                        accessibilityRole="button">
                        <Ionicons name="alert-circle-outline" size={20} color="#fff" />
                        <Text style={styles.botaoTexto}>Marcar pendente</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : (
                  <View style={styles.confirmacao}>
                    <Text style={styles.confirmacaoTitulo}>
                      {revisao === 'arquivar' ? 'Arquivar esta O.S.?' : 'Devolver como pendente?'}
                    </Text>
                    {revisao === 'arquivar' ? (
                      <Text style={styles.confirmacaoTexto}>
                        A O.S. sai da lista de ativas e fica em Arquivadas para consulta.
                      </Text>
                    ) : (
                      <>
                        <Text style={styles.confirmacaoTexto}>Descreva o que faltou ou foi mal executado (obrigatório).</Text>
                        <TextInput
                          style={styles.campoServico}
                          value={observacaoPendencia}
                          onChangeText={setObservacaoPendencia}
                          placeholder="Ex.: faltou identificar a caixa e organizar o cabo..."
                          placeholderTextColor="#64748b"
                          multiline
                          maxLength={1000}
                          editable={!salvandoRevisao}
                          accessibilityLabel="Pendência"
                        />
                      </>
                    )}
                    {erroRevisao && <Text style={[styles.erroInicioTexto, { marginTop: 12 }]}>{erroRevisao}</Text>}
                    <View style={styles.acoesConfirmacao}>
                      <TouchableOpacity
                        style={styles.botaoCancelar}
                        disabled={salvandoRevisao}
                        onPress={() => { setRevisao(null); setErroRevisao(null); }}>
                        <Text style={styles.cancelarTexto}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.botaoIniciar, styles.botaoConfirmar,
                          revisao === 'arquivar' ? styles.botaoArquivar : styles.botaoPendencia,
                          salvandoRevisao && styles.desabilitado]}
                        disabled={salvandoRevisao}
                        onPress={() => void confirmarRevisao()}>
                        {salvandoRevisao ? <ActivityIndicator color="#fff" /> :
                          <Text style={styles.botaoTexto}>Confirmar</Text>}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* CONCLUIR O.S. — apenas técnico ativo e ordem em andamento ou pendente */}
            {(ordem.status === 'EmAndamento' || ordem.status === 'Pendente') && ordem.podeConcluir === true && (
              <View style={styles.fechamento}>
                <Text style={styles.confirmacaoTitulo}>Fechamento da O.S.</Text>
                <Text style={styles.confirmacaoTexto}>Descreva o serviço realizado<Text style={styles.asterisco}> *</Text></Text>
                <TextInput
                  style={styles.campoServico}
                  value={servicoExecutado}
                  onChangeText={setServicoExecutado}
                  placeholder="Ex.: substituído conector e normalizado o sinal óptico..."
                  placeholderTextColor="#64748b"
                  multiline
                  editable={!concluindo && !confirmandoConclusao && !selecionandoFotos}
                  accessibilityLabel="Serviço executado"
                />
                <CampoCabo
                  tipo={cabo.tipo}
                  fibras={cabo.fibras}
                  onChange={v => { setCabo(v); setErroCabo(null); }}
                  erro={erroCabo}
                  desabilitado={concluindo || confirmandoConclusao}
                />
                <Text style={styles.fotosTitulo}>Reservas de cabo (opcional)</Text>
                <CampoReservasCabo
                  modo="colocar"
                  rede={ordem.rede ?? ''}
                  fixas={(ordem.reservasCabo ?? []).filter(rv => rv.tipo === 'solicitada')}
                  pontos={reservasColocadas}
                  onChange={setReservasColocadas}
                  desabilitado={concluindo || confirmandoConclusao}
                />
                <Text style={styles.fotosTitulo}>Anexar fotos do serviço{fotosFaltandoParaConcluir() > 0 && <Text style={styles.asterisco}> *</Text>}</Text>
                <Text style={styles.confirmacaoTexto}>
                  Obrigatório: no mínimo {ordem.minimoFotosConclusao ?? 2} fotos do serviço para concluir.
                  {(ordem.fotosServico ?? 0) > 0 ? ` Esta O.S. já tem ${ordem.fotosServico} foto(s) enviada(s) por técnico.` : ''}
                  {' '}Até 5 fotos na seleção, de até 5 MB cada (JPG, PNG ou WebP).
                </Text>
                <View style={styles.acoesFotos}>
                  {Platform.OS !== 'web' && (
                    <TouchableOpacity
                      style={[styles.botaoFoto, (concluindo || confirmandoConclusao || selecionandoFotos || fotosFechamento.length >= 5) && styles.desabilitado]}
                      disabled={concluindo || confirmandoConclusao || selecionandoFotos || fotosFechamento.length >= 5}
                      onPress={() => void selecionarFotos(true)}>
                      <Ionicons name="camera-outline" size={22} color={AZUL} />
                      <Text style={styles.fotoBotaoTexto}>Câmera</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.botaoFoto, (concluindo || confirmandoConclusao || selecionandoFotos || fotosFechamento.length >= 5) && styles.desabilitado]}
                    disabled={concluindo || confirmandoConclusao || selecionandoFotos || fotosFechamento.length >= 5}
                    onPress={() => void selecionarFotos(false)}>
                    <Ionicons name="images-outline" size={22} color={AZUL} />
                    <Text style={styles.fotoBotaoTexto}>Galeria</Text>
                  </TouchableOpacity>
                </View>
                {fotosFechamento.length > 0 && (
                  <View style={styles.gradeFotos}>
                    {fotosFechamento.map((foto, indice) => (
                      <View key={`${foto.uri}-${indice}`} style={styles.fotoItem}>
                        <Image source={{ uri: foto.uri }} style={styles.fotoMiniatura} />
                        <TouchableOpacity
                          accessibilityLabel={`Remover foto ${indice + 1}`}
                          disabled={concluindo || confirmandoConclusao || selecionandoFotos}
                          onPress={() => setFotosFechamento(anteriores => anteriores.filter(item => item !== foto))}
                          style={[styles.removerFoto, (concluindo || confirmandoConclusao || selecionandoFotos) && styles.desabilitado]}>
                          <Ionicons name="close-circle" size={24} color="#b91c1c" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
                <Text style={styles.confirmacaoTexto}>
                  {fotosFechamento.length} foto(s) aguardando envio.
                  {fotosFaltandoParaConcluir() > 0 ? ` Falta(m) ${fotosFaltandoParaConcluir()} para concluir.` : ''}
                </Text>
                {progressoFotos && <Text style={styles.confirmacaoTexto} accessibilityLiveRegion="polite">{progressoFotos}</Text>}
                {!confirmandoConclusao ? (
                  <TouchableOpacity
                    style={[styles.botaoIniciar, styles.botaoConcluir, concluindo && styles.desabilitado]}
                    onPress={solicitarConclusao}
                    disabled={concluindo || selecionandoFotos}
                    accessibilityRole="button"
                  >
                    {concluindo ? <ActivityIndicator color="#fff" /> :
                      <Ionicons name="checkmark-circle-outline" size={24} color="#fff" />}
                    <Text style={styles.botaoTexto}>{concluindo ? 'Concluindo O.S...' : 'Concluir O.S.'}</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.confirmacao}>
                    <Text style={styles.confirmacaoTitulo}>Confirmar fechamento?</Text>
                    <Text style={styles.confirmacaoTexto}>
                      As fotos selecionadas serão enviadas primeiro. O serviço executado será registrado em seu nome e a ordem será concluída.
                    </Text>
                    <View style={styles.acoesConfirmacao}>
                      <TouchableOpacity style={styles.botaoCancelar} onPress={() => setConfirmandoConclusao(false)}>
                        <Text style={styles.cancelarTexto}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.botaoIniciar, styles.botaoConfirmar, styles.botaoConcluir]} onPress={() => void confirmarConclusao()}>
                        <Text style={styles.botaoTexto}>Confirmar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {sucesso && (
              <View style={[styles.mensagem, styles.mensagemSucesso]} accessibilityLiveRegion="polite">
                <Ionicons name="checkmark-circle-outline" size={24} color="#15803d" />
                <Text style={styles.sucessoTexto}>{sucesso}</Text>
              </View>
            )}
            {erroInicio && (
              <View style={[styles.mensagem, styles.mensagemErro]} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={24} color="#dc2626" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.erroInicioTexto}>{erroInicio}</Text>
                  {ordem.status !== 'EmAndamento' && (
                    <TouchableOpacity onPress={() => setTentativa(v => v + 1)} style={{ marginTop: 8 }}>
                      <Text style={styles.atualizarTexto}>Atualizar ordem</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
          </View>

          {/* SERVIÇO */}
          <View style={styles.card}>
            <Text style={styles.secao}>Informações do serviço</Text>
            <Campo titulo="Local do serviço" valor={ordem.localServico} />
            <Campo titulo="Descrição" valor={ordem.descricao} />
            <Campo titulo="Prioridade" valor={ordem.prioridade} />
            <Campo titulo="Rede" valor={ordem.rede} />
            <Campo titulo="Caixa" valor={ordem.caixa} />
            {ordem.caboSolicitado ? <Campo titulo="Cabo solicitado" valor={ordem.caboSolicitado} /> : null}
            <Campo titulo="Observações" valor={ordem.observacoes} />
            {ordem.status === 'Pendente' || ordem.observacaoPendencia ? (
              <Campo titulo="Pendência apontada pelo projetista" valor={ordem.observacaoPendencia} />
            ) : null}
            {ordem.status === 'Concluida' || ordem.servicoExecutado ? (
              <Campo titulo="Serviço executado" valor={ordem.servicoExecutado} />
            ) : null}
            {ordem.caboUtilizado ? <Campo titulo="Cabo utilizado" valor={ordem.caboUtilizado} /> : null}
          </View>

          {/* RESERVAS DE CABO (só para ver; o técnico marca no fechamento) */}
          {(ordem.reservasCabo?.length ?? 0) > 0 &&
            !((ordem.status === 'EmAndamento' || ordem.status === 'Pendente') && ordem.podeConcluir === true) && (
            <View style={styles.card}>
              <Text style={styles.secao}>Reservas de cabo</Text>
              <CampoReservasCabo modo="ver" rede={ordem.rede ?? ''} fixas={ordem.reservasCabo ?? []} />
            </View>
          )}

          {/* LOCALIZAÇÃO (GPS) */}
          <LocalizacaoOrdem
            ordem={ordem}
            formatarData={formatarData}
            onAtualizada={(dados) => setOrdem(atual => (atual ? { ...atual, ...dados } : atual))}
          />

          {/* DATAS */}
          <View style={styles.card}>
            <Text style={styles.secao}>Datas</Text>
            <Campo titulo="Data de abertura" valor={formatarData(ordem.dataAbertura)} />
            <Campo titulo="Data de conclusão" valor={formatarData(ordem.dataConclusao)} />
            {(ordem.status === 'Arquivada' || ordem.dataArquivamento) && (
              <Campo titulo="Data de arquivamento" valor={formatarData(ordem.dataArquivamento ?? null)} />
            )}
          </View>

          {/* RESPONSÁVEIS */}
          <View style={styles.card}>
            <Text style={styles.secao}>Responsáveis</Text>
            <Campo titulo="Técnico responsável" valor={ordem.tecnicoResponsavelNome ?? ordem.tecnicoResponsavelId} />
            {(ordem.status === 'Concluida' || ordem.tecnicoExecutorId != null) && (
              <Campo titulo="Técnico executor" valor={ordem.tecnicoExecutorNome || ordem.tecnicoExecutorId} />
            )}
            <Campo titulo="Operador" valor={ordem.operadorNome ?? ordem.operadorId} />
            <Campo titulo="Projetista" valor={ordem.projetistaNome ?? ordem.projetistaId} />
          </View>

          {/* FEEDBACK (nota de 1 a 5) — só depois de arquivada; aí todos avaliam */}
          {ordem.status === 'Arquivada' && ordem.excluida !== true && (
            <FeedbackOrdem key={`feedback-${ordem.id}-${ordem.status}`} ordemServicoId={ordem.id} versao={versaoFeedback} />
          )}

          {/* EVIDÊNCIAS FOTOGRÁFICAS — componente original, sem alterações */}
          <GaleriaFotos key={`${ordem.id}-${versaoGaleria}`} ordemServicoId={ordem.id} />
        </KeyboardAwareScrollView>
      ) : (
        <View style={styles.centro}>
          <Text style={styles.info}>Ordem não encontrada.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pendenteEnvio: { flexDirection: 'row', gap: 10, backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fcd34d', borderRadius: 10, padding: 12, marginTop: 12 },
  pendenteEnvioErro: { backgroundColor: '#fef2f2', borderColor: '#fca5a5' },
  pendenteEnvioTitulo: { color: '#92400e', fontWeight: 'bold', fontSize: 14 },
  pendenteEnvioTexto: { color: '#475569', fontSize: 13, marginTop: 3, lineHeight: 18 },
  pendenteEnvioBotoes: { flexDirection: 'row', gap: 18, marginTop: 8 },
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { backgroundColor: AZUL, paddingHorizontal: 20, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 14 },
  voltar: { padding: 5 },
  headerTitulo: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  headerSubtitulo: { color: '#dbeafe', fontSize: 12, marginTop: 5 },
  conteudo: { padding: 16, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  numero: { color: AZUL, fontSize: 12, fontWeight: 'bold', marginBottom: 8 },
  titulo: { fontSize: 21, fontWeight: 'bold', color: '#0f172a' },
  statusContainer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  statusTexto: { fontSize: 14, color: '#334155', fontWeight: '600' },
  secao: { fontSize: 17, fontWeight: 'bold', color: AZUL, marginBottom: 18 },
  campo: { marginBottom: 18 },
  label: { fontSize: 12, color: '#64748b', marginBottom: 5 },
  valor: { fontSize: 15, color: '#0f172a', lineHeight: 22 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  info: { color: '#64748b', marginTop: 12, textAlign: 'center' },
  erro: { color: '#dc2626', textAlign: 'center', marginTop: 12 },
  botaoVoltar: { backgroundColor: AZUL, borderRadius: 10, padding: 14, marginTop: 20 },
  botaoTexto: { color: '#fff', fontWeight: 'bold' },
  botaoIniciar: { backgroundColor: AZUL, borderRadius: 10, padding: 14, marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  desabilitado: { opacity: 0.65 },
  confirmacao: { backgroundColor: '#eff6ff', borderRadius: 10, padding: 14, marginTop: 18, borderWidth: 1, borderColor: '#bfdbfe' },
  confirmacaoTitulo: { color: AZUL, fontWeight: 'bold', fontSize: 15 },
  confirmacaoTexto: { color: '#334155', fontSize: 14, marginTop: 8, lineHeight: 20 },
  acoesConfirmacao: { flexDirection: 'row', gap: 10, marginTop: 14 },
  botaoCancelar: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#94a3b8', padding: 12, alignItems: 'center', justifyContent: 'center' },
  cancelarTexto: { color: '#334155', fontWeight: 'bold' },
  botaoConfirmar: { flex: 1, marginTop: 0, padding: 12 },
  mensagem: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, padding: 12, marginTop: 16, borderWidth: 1 },
  mensagemSucesso: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  sucessoTexto: { color: '#15803d', flex: 1, fontWeight: '600' },
  mensagemErro: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  erroInicioTexto: { color: '#b91c1c', lineHeight: 20 },
  atualizarTexto: { color: AZUL, fontWeight: 'bold' },
  fechamento: { marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderColor: '#e2e8f0' },
  campoServico: { minHeight: 110, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 12, marginTop: 12, backgroundColor: '#fff', color: '#0f172a', fontSize: 15, textAlignVertical: 'top' },
  botaoConcluir: { backgroundColor: '#15803d' },
  asterisco: { color: '#dc2626', fontSize: 12, fontWeight: '700' },
  botaoArquivar: { backgroundColor: '#475569' },
  botaoPendencia: { backgroundColor: '#b91c1c' },
  botaoExcluir: { borderRadius: 10, padding: 12, marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, borderWidth: 1, borderColor: '#f1c4c4', backgroundColor: '#fff' },
  botaoExcluirTexto: { color: '#b91c1c', fontWeight: 'bold' },
  confirmacaoExcluir: { backgroundColor: '#fdf5f5', borderColor: '#f1c4c4' },
  seloExcluida: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, backgroundColor: '#fbeaea', borderWidth: 1, borderColor: '#f1c4c4', marginLeft: 6 },
  seloExcluidaTexto: { color: '#9b2c2c', fontSize: 12, fontWeight: 'bold' },
  avisoExcluida: { marginTop: 14, padding: 12, borderRadius: 10, backgroundColor: '#fdf5f5', borderWidth: 1, borderColor: '#f1c4c4', borderLeftWidth: 4, borderLeftColor: '#c0392b' },
  avisoExcluidaTitulo: { color: '#5a1f1f', fontWeight: 'bold', lineHeight: 20 },
  avisoExcluidaTexto: { color: '#5a1f1f', marginTop: 6, lineHeight: 20 },
  avisoExcluidaNota: { color: '#64748b', fontSize: 12, marginTop: 6 },
  campoTexto: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 12, marginTop: 8, backgroundColor: '#fff', color: '#0f172a', fontSize: 15 },
  fotosTitulo: { color: AZUL, fontSize: 15, fontWeight: 'bold', marginTop: 18 },
  acoesFotos: { flexDirection: 'row', gap: 10, marginTop: 12 },
  botaoFoto: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#bfdbfe', backgroundColor: '#eff6ff' },
  fotoBotaoTexto: { color: AZUL, fontWeight: 'bold' },
  gradeFotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  fotoItem: { position: 'relative', width: 78, height: 78 },
  fotoMiniatura: { width: 78, height: 78, borderRadius: 8, backgroundColor: '#e2e8f0' },
  removerFoto: { position: 'absolute', top: 0, right: 0, backgroundColor: '#fff', borderRadius: 16 },
});
