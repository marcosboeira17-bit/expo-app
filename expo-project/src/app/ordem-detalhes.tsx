
import React, { useCallback, useState } from 'react';
import GaleriaFotos from '../components/GaleriaFotos';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import {
  router,
  useLocalSearchParams,
  useFocusEffect,
} from 'expo-router';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  buscarOrdemPorId,
  type OrdemServico,
} from '../services/ordensServico';

const AZUL = '#0d47a1';

function formatarData(data: string | null) {
  if (!data) return 'Não informada';

  const valor = new Date(data);

  if (Number.isNaN(valor.getTime())) {
    return 'Data inválida';
  }

  return valor.toLocaleDateString('pt-BR');
}

function nomeStatus(status: string) {
  switch (status) {
    case 'Nova':
      return 'Nova';
    case 'EmAndamento':
      return 'Em andamento';
    case 'Concluida':
      return 'Concluída';
    case 'Arquivada':
      return 'Arquivada';
    default:
      return status;
  }
}

function Campo({
  titulo,
  valor,
}: {
  titulo: string;
  valor?: string | number | null;
}) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{titulo}</Text>

      <Text style={styles.valor}>
        {valor === null ||
        valor === undefined ||
        valor === ''
          ? 'Não informado'
          : String(valor)}
      </Text>
    </View>
  );
}

export default function OrdemDetalhesScreen() {
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{
    id: string;
  }>();

  const [ordem, setOrdem] =
    useState<OrdemServico | null>(null);

  const [carregando, setCarregando] =
    useState(true);

  const [erro, setErro] =
    useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;

      async function carregar() {
        setCarregando(true);
        setErro(null);
        setOrdem(null);

        try {
          const numero = Number(id);

          if (
            !Number.isInteger(numero) ||
            numero <= 0
          ) {
            throw new Error(
              'Número da ordem inválido.'
            );
          }

          const dados =
            await buscarOrdemPorId(numero);

          if (ativo) {
            setOrdem(dados);
          }
        } catch (e) {
          if (ativo) {
            setErro(
              e instanceof Error
                ? e.message
                : 'Erro ao consultar a ordem.'
            );
          }
        } finally {
          if (ativo) {
            setCarregando(false);
          }
        }
      }

      carregar();

      return () => {
        ativo = false;
      };
    }, [id])
  );

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 12 },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.voltar}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color="#fff"
          />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitulo}>
            Detalhes da O.S.
          </Text>

          <Text style={styles.headerSubtitulo}>
            Ordem de serviço #{id}
          </Text>
        </View>
      </View>

      {carregando ? (
        <View style={styles.centro}>
          <ActivityIndicator
            size="large"
            color={AZUL}
          />

          <Text style={styles.info}>
            Carregando ordem de serviço...
          </Text>
        </View>
      ) : erro ? (
        <View style={styles.centro}>
          <Ionicons
            name="alert-circle-outline"
            size={42}
            color="#dc2626"
          />

          <Text style={styles.erro}>
            {erro}
          </Text>

          <TouchableOpacity
            style={styles.botaoVoltar}
            onPress={() => router.back()}
          >
            <Text style={styles.botaoTexto}>
              Voltar para a lista
            </Text>
          </TouchableOpacity>
        </View>
      ) : ordem ? (
        <ScrollView
          contentContainerStyle={[
            styles.conteudo,
            {
              paddingBottom:
                insets.bottom + 30,
            },
          ]}
        >
          {/* IDENTIFICAÇÃO */}
          <View style={styles.card}>
            <Text style={styles.numero}>
              ORDEM DE SERVIÇO #{ordem.id}
            </Text>

            <Text style={styles.titulo}>
              {ordem.titulo}
            </Text>

            <View style={styles.statusContainer}>
              <Ionicons
                name="ellipse"
                size={12}
                color={
                  ordem.status === 'Concluida'
                    ? '#16a34a'
                    : ordem.status === 'EmAndamento'
                    ? '#f59e0b'
                    : '#2563eb'
                }
              />

              <Text style={styles.statusTexto}>
                {nomeStatus(ordem.status)}
              </Text>
            </View>
          </View>

          {/* SERVIÇO */}
          <View style={styles.card}>
            <Text style={styles.secao}>
              Informações do serviço
            </Text>

            <Campo
              titulo="Local do serviço"
              valor={ordem.localServico}
            />

            <Campo
              titulo="Descrição"
              valor={ordem.descricao}
            />

            <Campo
              titulo="Prioridade"
              valor={ordem.prioridade}
            />

            <Campo
              titulo="Observações"
              valor={ordem.observacoes}
            />
          </View>

          {/* DATAS */}
          <View style={styles.card}>
            <Text style={styles.secao}>
              Datas
            </Text>

            <Campo
              titulo="Data de abertura"
              valor={formatarData(
                ordem.dataAbertura
              )}
            />

            <Campo
              titulo="Data de conclusão"
              valor={formatarData(
                ordem.dataConclusao
              )}
            />
          </View>

          {/* RESPONSÁVEIS */}
          <View style={styles.card}>
            <Text style={styles.secao}>
              Responsáveis
            </Text>

            {/* EVIDÊNCIAS FOTOGRÁFICAS */}
<GaleriaFotos ordemServicoId={ordem.id} />

            <Campo
              titulo="Técnico responsável (ID)"
              valor={ordem.tecnicoResponsavelId}
            />

            <Campo
              titulo="Operador (ID)"
              valor={ordem.operadorId}
            />

            <Campo
              titulo="Projetista (ID)"
              valor={ordem.projetistaId}
            />
          </View>
        </ScrollView>
      ) : (
        <View style={styles.centro}>
          <Text style={styles.info}>
            Ordem não encontrada.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },

  header: {
    backgroundColor: AZUL,
    paddingHorizontal: 20,
    paddingBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  voltar: {
    padding: 5,
  },

  headerTitulo: {
    color: '#fff',
    fontSize: 21,
    fontWeight: 'bold',
  },

  headerSubtitulo: {
    color: '#dbeafe',
    fontSize: 12,
    marginTop: 5,
  },

  conteudo: {
    padding: 16,
    gap: 14,
  },

  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },

  numero: {
    color: AZUL,
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 8,
  },

  titulo: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#0f172a',
  },

  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },

  statusTexto: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '600',
  },

  secao: {
    fontSize: 17,
    fontWeight: 'bold',
    color: AZUL,
    marginBottom: 18,
  },

  campo: {
    marginBottom: 18,
  },

  label: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 5,
  },

  valor: {
    fontSize: 15,
    color: '#0f172a',
    lineHeight: 22,
  },

  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 25,
  },

  info: {
    color: '#64748b',
    marginTop: 12,
    textAlign: 'center',
  },

  erro: {
    color: '#dc2626',
    textAlign: 'center',
    marginTop: 12,
  },

  botaoVoltar: {
    backgroundColor: AZUL,
    borderRadius: 10,
    padding: 14,
    marginTop: 20,
  },

  botaoTexto: {
    color: '#fff',
    fontWeight: 'bold',
  },
});
