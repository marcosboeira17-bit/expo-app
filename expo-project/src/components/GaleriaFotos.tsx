
import React, {
  useCallback,
  useState,
} from 'react';

import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  StyleSheet,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { useFocusEffect } from 'expo-router';

import {
  listarFotos,
  obterFonteFoto,
  type FotoOrdemServico,
} from '../services/fotos';

const AZUL = '#0d47a1';

type FotoComFonte = {
  foto: FotoOrdemServico;
  fonte: Awaited<ReturnType<typeof obterFonteFoto>>;
};

export default function GaleriaFotos({
  ordemServicoId,
}: {
  ordemServicoId: number;
}) {
  const [fotos, setFotos] =
    useState<FotoComFonte[]>([]);

  const [carregando, setCarregando] =
    useState(true);

  const [erro, setErro] =
    useState<string | null>(null);

  const [selecionada, setSelecionada] =
    useState<FotoComFonte | null>(null);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;

      async function carregar() {
        setCarregando(true);
        setErro(null);

        try {
          const registros =
            await listarFotos(ordemServicoId);

          const imagens = await Promise.all(
            registros.map(async (foto) => ({
              foto,
              fonte: await obterFonteFoto(foto.id),
            }))
          );

          if (ativo) {
            setFotos(imagens);
          }
        } catch (e) {
          if (ativo) {
            setErro(
              e instanceof Error
                ? e.message
                : 'Erro ao carregar fotografias.'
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
    }, [ordemServicoId])
  );

  return (
    <View style={styles.card}>
      <View style={styles.cabecalho}>
        <Ionicons
          name="images-outline"
          size={22}
          color={AZUL}
        />

        <Text style={styles.titulo}>
          Evidências Fotográficas
        </Text>
      </View>

      {carregando ? (
        <ActivityIndicator color={AZUL} />
      ) : erro ? (
        <Text style={styles.erro}>{erro}</Text>
      ) : fotos.length === 0 ? (
        <Text style={styles.vazio}>
          Nenhuma fotografia cadastrada.
        </Text>
      ) : (
        <>
          <Text style={styles.contador}>
            {fotos.length} fotografia(s)
          </Text>

          <View style={styles.grade}>
            {fotos.map((item) => (
              <TouchableOpacity
                key={item.foto.id}
                onPress={() =>
                  setSelecionada(item)
                }
                activeOpacity={0.8}
              >
                <Image
                  source={item.fonte}
                  style={styles.miniatura}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Modal
        visible={selecionada !== null}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setSelecionada(null)
        }
      >
        <View style={styles.modal}>
          <TouchableOpacity
            style={styles.fechar}
            onPress={() =>
              setSelecionada(null)
            }
          >
            <Ionicons
              name="close"
              size={30}
              color="#fff"
            />
          </TouchableOpacity>

          {selecionada && (
            <>
              <Image
                source={selecionada.fonte}
                style={styles.imagemGrande}
                resizeMode="contain"
              />

              <Text style={styles.legenda}>
                {selecionada.foto.descricao ||
                  selecionada.foto.nomeArquivo}
              </Text>

              <Text style={styles.usuario}>
                Enviada por:{' '}
                {selecionada.foto.usuarioEnvioNome ||
                  'Não identificado'}
              </Text>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },

  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 15,
  },

  titulo: {
    fontSize: 17,
    fontWeight: 'bold',
    color: AZUL,
    flexShrink: 1,
  },

  contador: {
    color: '#64748b',
    marginBottom: 12,
  },

  grade: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  miniatura: {
    width: 92,
    height: 92,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },

  vazio: {
    color: '#64748b',
  },

  erro: {
    color: '#dc2626',
  },

  modal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 15,
  },

  fechar: {
    position: 'absolute',
    top: 55,
    right: 20,
    zIndex: 10,
  },

  imagemGrande: {
    width: '100%',
    height: '70%',
  },

  legenda: {
    color: '#fff',
    marginTop: 15,
    textAlign: 'center',
  },

  usuario: {
    color: '#cbd5e1',
    marginTop: 8,
  },
});
