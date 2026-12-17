import React, { useCallback, useEffect, useRef, useState } from 'react';
import { mensagemErro } from '../services/filaOrdens';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { buscarFeedbacks, enviarFeedback, type ListaFeedbacks } from '../services/ordensServico';

const AZUL = '#0d47a1';
const AMARELO = '#f59e0b';

// Feedback do serviço: nota de 1 a 5 estrelas e comentário.
// Só depois que o projetista arquiva a O.S.; aí qualquer usuário avalia (mesma regra do web).
// Um feedback por usuário: enviar de novo atualiza o anterior.

function Estrelas({ nota, tamanho = 18 }: { nota: number; tamanho?: number }) {
  return (
    <View style={styles.estrelas}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons key={n} name={n <= Math.round(nota) ? 'star' : 'star-outline'} size={tamanho} color={AMARELO} />
      ))}
    </View>
  );
}

function formatarDataUtc(valor: string | null) {
  if (!valor) return '';
  // As datas do feedback são gravadas em UTC; sem "Z" o JS leria como horário local.
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(valor) ? valor : `${valor}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

export default function FeedbackOrdem({ ordemServicoId, onEnviado, versao = 0 }: {
  ordemServicoId: number;
  onEnviado?: (media: number | null, total: number) => void;
  // Muda quando alguém dá feedback: recarrega a lista sem apagar o que está sendo digitado.
  versao?: number;
}) {
  const [dados, setDados] = useState<ListaFeedbacks | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const montado = useRef(true);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await buscarFeedbacks(ordemServicoId);
      if (!montado.current) return;
      setDados(lista);
    } catch (e) {
      if (montado.current) setErro(mensagemErro(e, 'Não foi possível carregar os feedbacks.'));
    } finally {
      if (montado.current) setCarregando(false);
    }
  }, [ordemServicoId]);

  useEffect(() => {
    montado.current = true;
    void carregar();
    return () => { montado.current = false; };
  }, [carregar, versao]);

  const meu = dados?.feedbacks.find((f) => f.meu) ?? null;

  function abrirFormulario() {
    setNota(meu?.nota ?? 0);
    setComentario(meu?.comentario ?? '');
    setErro(null);
    setSucesso(null);
    setAberto(true);
  }

  async function enviar() {
    if (enviando) return;
    if (nota < 1) { setErro('Escolha uma nota de 1 a 5 estrelas.'); return; }
    if (!comentario.trim()) { setErro('Escreva um comentário sobre o serviço.'); return; }
    setEnviando(true);
    setErro(null);
    try {
      const resultado = await enviarFeedback(ordemServicoId, nota, comentario);
      if (!montado.current) return;
      setAberto(false);
      setSucesso(resultado.mensagem);
      const lista = await buscarFeedbacks(ordemServicoId).catch(() => null);
      if (lista && montado.current) {
        setDados(lista);
        onEnviado?.(lista.media, lista.total);
      }
    } catch (e) {
      if (montado.current) setErro(mensagemErro(e, 'Não foi possível enviar o feedback.'));
    } finally {
      if (montado.current) setEnviando(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.secao}>Feedback do serviço</Text>

      {carregando && !dados ? (
        <ActivityIndicator color={AZUL} style={{ marginVertical: 10 }} />
      ) : dados ? (
        <>
          {dados.total > 0 && dados.media != null ? (
            <View style={styles.resumo}>
              <Estrelas nota={dados.media} tamanho={22} />
              <Text style={styles.resumoTexto}>
                {dados.media.toFixed(1).replace('.', ',')} de 5 ({dados.total} {dados.total === 1 ? 'avaliação' : 'avaliações'})
              </Text>
            </View>
          ) : (
            <Text style={styles.texto}>Ainda sem avaliações.</Text>
          )}

          {dados.feedbacks.map((f) => (
            <View key={f.id} style={styles.item}>
              <View style={styles.linha}>
                <Text style={styles.autor} numberOfLines={1}>{f.usuarioNome}{f.meu ? ' (você)' : ''}</Text>
                <Estrelas nota={f.nota} tamanho={14} />
              </View>
              <Text style={styles.texto}>{f.comentario}</Text>
              <Text style={styles.data}>{formatarDataUtc(f.dataAtualizacaoUtc ?? f.dataCriacaoUtc)}</Text>
            </View>
          ))}

          {dados.podeAvaliar && !aberto && (
            <TouchableOpacity style={styles.botao} onPress={abrirFormulario} accessibilityRole="button">
              <Ionicons name={meu ? 'create-outline' : 'star-outline'} size={20} color="#fff" />
              <Text style={styles.botaoTexto}>{meu ? 'Editar meu feedback' : 'Dar feedback'}</Text>
            </TouchableOpacity>
          )}

          {aberto && (
            <View style={styles.formulario}>
              <Text style={styles.rotulo}>Nota</Text>
              <View style={styles.estrelas}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <TouchableOpacity
                    key={n}
                    onPress={() => setNota(n)}
                    disabled={enviando}
                    accessibilityRole="button"
                    accessibilityLabel={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
                    style={{ padding: 4 }}>
                    <Ionicons name={n <= nota ? 'star' : 'star-outline'} size={34} color={AMARELO} />
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.rotulo}>Comentário</Text>
              <TextInput
                style={styles.campo}
                value={comentario}
                onChangeText={setComentario}
                placeholder="Como ficou o serviço?"
                placeholderTextColor="#64748b"
                multiline
                maxLength={1000}
                editable={!enviando}
                accessibilityLabel="Comentário do feedback"
              />
              <View style={styles.acoes}>
                <TouchableOpacity style={styles.cancelar} disabled={enviando} onPress={() => { setAberto(false); setErro(null); }}>
                  <Text style={styles.cancelarTexto}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.botao, styles.confirmar, enviando && styles.desabilitado]} disabled={enviando} onPress={() => void enviar()}>
                  {enviando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>Enviar</Text>}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </>
      ) : null}

      {!!sucesso && <Text style={styles.sucesso} accessibilityLiveRegion="polite">{sucesso}</Text>}
      {!!erro && (
        <View>
          <Text style={styles.erro} accessibilityLiveRegion="polite">{erro}</Text>
          {!dados && (
            <TouchableOpacity onPress={() => void carregar()} style={{ marginTop: 8 }}>
              <Text style={styles.link}>Tentar novamente</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  secao: { fontSize: 17, fontWeight: 'bold', color: AZUL, marginBottom: 14 },
  resumo: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' },
  resumoTexto: { color: '#334155', fontWeight: '600' },
  estrelas: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  item: { borderTopWidth: 1, borderColor: '#e2e8f0', paddingTop: 12, marginTop: 12, gap: 4 },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  autor: { color: '#0f172a', fontWeight: 'bold', flexShrink: 1 },
  texto: { color: '#334155', fontSize: 14, lineHeight: 20 },
  data: { color: '#64748b', fontSize: 12 },
  botao: { backgroundColor: AZUL, borderRadius: 10, padding: 14, marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  botaoTexto: { color: '#fff', fontWeight: 'bold' },
  formulario: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderColor: '#e2e8f0' },
  rotulo: { color: AZUL, fontWeight: 'bold', marginTop: 8, marginBottom: 6 },
  campo: { minHeight: 90, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 12, backgroundColor: '#fff', color: '#0f172a', fontSize: 15, textAlignVertical: 'top' },
  acoes: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelar: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#94a3b8', padding: 12, alignItems: 'center', justifyContent: 'center' },
  cancelarTexto: { color: '#334155', fontWeight: 'bold' },
  confirmar: { flex: 1, marginTop: 0, padding: 12 },
  desabilitado: { opacity: 0.65 },
  sucesso: { color: '#15803d', fontWeight: '600', marginTop: 12 },
  erro: { color: '#b91c1c', marginTop: 12, lineHeight: 20 },
  link: { color: AZUL, fontWeight: 'bold' },
});
