import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

const API_URL =
  "https://marcosboeira-001-site1.ltempurl.com/api/ordensservico";

type OrdemServico = {
  id: number;
  titulo: string;
  localServico: string;
  descricao: string;
  prioridade: string;
  status: string;
  dataAbertura: string;
  dataConclusao?: string | null;
  observacoes?: string | null;
};

export default function HomeScreen() {
  const [ordens, setOrdens] = useState<OrdemServico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");

  async function carregarOrdens() {
    try {
      setErro("");

      const resposta = await fetch(API_URL);

      if (!resposta.ok) {
        throw new Error(`Erro HTTP: ${resposta.status}`);
      }

      const dados = await resposta.json();

      setOrdens(dados);
    } catch (error) {
      console.error(error);
      setErro("Não foi possível conectar à API.");
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }

  useEffect(() => {
    carregarOrdens();
  }, []);

  function atualizar() {
    setAtualizando(true);
    carregarOrdens();
  }

  if (carregando) {
    return (
      <View style={styles.centralizado}>
        <ActivityIndicator size="large" />
        <Text style={styles.textoCarregando}>
          Carregando Ordens de Serviço...
        </Text>
      </View>
    );
  }

  if (erro) {
    return (
      <View style={styles.centralizado}>
        <Text style={styles.erro}>{erro}</Text>
        <Text style={styles.subtexto}>
          Verifique sua conexão com a internet e tente novamente.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <Text style={styles.titulo}>Infra System</Text>
        <Text style={styles.subtitulo}>
          Ordens de Serviço
        </Text>
      </View>

      <FlatList
        data={ordens}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={atualizar}
          />
        }
        ListEmptyComponent={
          <Text style={styles.vazio}>
            Nenhuma Ordem de Serviço encontrada.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.os}>
              O.S. #{item.id}
            </Text>

            <Text style={styles.tituloOS}>
              {item.titulo}
            </Text>

            <Text style={styles.info}>
              📍 {item.localServico}
            </Text>

            <Text style={styles.info}>
              Prioridade: {item.prioridade}
            </Text>

            <Text style={styles.info}>
              Status: {item.status}
            </Text>

            <Text style={styles.descricao}>
              {item.descricao}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f2f4f7",
  },

  cabecalho: {
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: "#0d47a1",
  },

  titulo: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "bold",
  },

  subtitulo: {
    color: "#dbeafe",
    fontSize: 16,
    marginTop: 4,
  },

  card: {
    backgroundColor: "#ffffff",
    marginHorizontal: 15,
    marginTop: 15,
    padding: 18,
    borderRadius: 12,
    elevation: 3,
  },

  os: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#666666",
  },

  tituloOS: {
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 5,
    marginBottom: 10,
  },

  info: {
    fontSize: 15,
    marginTop: 5,
  },

  descricao: {
    fontSize: 14,
    color: "#555555",
    marginTop: 12,
  },

  centralizado: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  textoCarregando: {
    marginTop: 12,
    fontSize: 16,
  },

  erro: {
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
  },

  subtexto: {
    marginTop: 10,
    textAlign: "center",
    color: "#666666",
  },

  vazio: {
    textAlign: "center",
    marginTop: 40,
    color: "#666666",
  },
});