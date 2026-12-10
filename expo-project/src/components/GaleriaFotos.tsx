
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
  type ImageSourcePropType,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import {
  listarFotos,
  obterFonteFoto,
  liberarFonteFoto,
  type FotoOrdemServico,
} from '../services/fotos';

const AZUL = '#0d47a1';

// DataEnvio é armazenada em UTC no SQL Server. Quando a API
// retorna uma data sem fuso, interpretamos o valor como UTC.
function formatarDataEnvio(data: string | null | undefined): string {
  if (!data) return 'Não informada';

  const texto = data.trim();
  if (!texto) return 'Não informada';

  const possuiFuso = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(texto);
  const valor = new Date(possuiFuso ? texto : `${texto}Z`);

  if (Number.isNaN(valor.getTime())) return 'Data inválida';

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(valor).replace(', ', ' às ');
}


// ==========================================
// MODELOS
// ==========================================

type FotoComFonte = {
  foto: FotoOrdemServico;
  fonte: ImageSourcePropType | null;
  erro?: string;
};

type ProgressoCarregamento = {
  atual: number;
  total: number;
};

// ==========================================
// COMPONENTE GALERIA DE FOTOGRAFIAS
// ==========================================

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

  const [erroAmpliacao, setErroAmpliacao] =
    useState<string | null>(null);

  const [tentativa, setTentativa] =
    useState(0);

  const [progresso, setProgresso] =
    useState<ProgressoCarregamento>({
      atual: 0,
      total: 0,
    });

  // ==========================================
  // CARREGAR FOTOGRAFIAS
  // ==========================================

  useFocusEffect(
    useCallback(() => {

      let ativo = true;

      const fontesCarregadas:
        ImageSourcePropType[] = [];

      async function carregar() {

        setCarregando(true);
        setErro(null);
        setErroAmpliacao(null);
        setSelecionada(null);
        setFotos([]);

        setProgresso({
          atual: 0,
          total: 0,
        });

        try {

          const registros =
            await listarFotos(ordemServicoId);

          if (!ativo) {
            return;
          }

          const imagens: FotoComFonte[] = [];

          setProgresso({
            atual: 0,
            total: registros.length,
          });

          // ==================================
          // CARREGAR UMA FOTO POR VEZ
          // ==================================

          for (
            let i = 0;
            i < registros.length;
            i++
          ) {

            if (!ativo) {
              break;
            }

            const foto = registros[i];

            try {

              const fonte =
                await obterFonteFoto(foto.id);

              if (!ativo) {

                liberarFonteFoto(fonte);
                break;
              }

              fontesCarregadas.push(fonte);

              imagens.push({
                foto,
                fonte,
              });

            } catch (e) {

              if (!ativo) {
                break;
              }

              const mensagem =
                e instanceof Error
                  ? e.message
                  : 'Erro desconhecido.';

              console.warn(
                `Erro ao carregar foto ${foto.id}:`,
                mensagem
              );

              imagens.push({
                foto,
                fonte: null,
                erro: mensagem,
              });
            }

            if (ativo) {

              setProgresso({
                atual: i + 1,
                total: registros.length,
              });
            }
          }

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

      void carregar();

      // ======================================
      // LIMPEZA AO SAIR DA TELA
      // ======================================

      return () => {

        ativo = false;

        fontesCarregadas.forEach(fonte =>
          liberarFonteFoto(fonte)
        );

        fontesCarregadas.length = 0;

        setSelecionada(null);
        setFotos([]);
      };

    }, [ordemServicoId, tentativa])
  );

  // ==========================================
  // ATUALIZAR GALERIA
  // ==========================================

  function atualizarGaleria() {

    setSelecionada(null);
    setErroAmpliacao(null);

    setTentativa(valor => valor + 1);
  }

  // ==========================================
  // TRATAR ERRO DE RENDERIZAÇÃO
  // ==========================================

  function tratarErroImagem(
    fotoId: number,
    mensagem: string
  ) {

    console.warn(
      `Erro ao renderizar foto ${fotoId}:`,
      mensagem
    );

    setFotos(anteriores =>
      anteriores.map(item => {

        if (item.foto.id !== fotoId) {
          return item;
        }

        return {
          ...item,
          fonte: null,
          erro:
            mensagem ||
            'Não foi possível exibir a fotografia.',
        };
      })
    );
  }

  // ==========================================
  // ABRIR FOTOGRAFIA
  // ==========================================

  function abrirFoto(item: FotoComFonte) {

    setErroAmpliacao(null);
    setSelecionada(item);
  }

  // ==========================================
  // FECHAR FOTOGRAFIA
  // ==========================================

  function fecharFoto() {

    setSelecionada(null);
    setErroAmpliacao(null);
  }

  // ==========================================
  // CONTADORES
  // ==========================================

  const quantidadeErros =
    fotos.filter(item => item.erro).length;

  const percentual =
    progresso.total > 0
      ? Math.round(
          (progresso.atual / progresso.total) * 100
        )
      : 0;

  // ==========================================
  // INTERFACE
  // ==========================================

  return (

    <View style={styles.card}>

      {/* CABEÇALHO */}

      <View style={styles.cabecalho}>

        <Ionicons
          name="images-outline"
          size={22}
          color={AZUL}
        />

        <Text style={styles.titulo}>
          Evidências Fotográficas
        </Text>

        <TouchableOpacity
          style={styles.botaoAtualizar}
          onPress={atualizarGaleria}
          disabled={carregando}
          accessibilityLabel="Atualizar fotografias"
        >

          <Ionicons
            name="refresh-outline"
            size={23}
            color={
              carregando
                ? '#94a3b8'
                : AZUL
            }
          />

        </TouchableOpacity>

      </View>

      {/* CARREGAMENTO */}

      {carregando ? (

        <View style={styles.centro}>

          <ActivityIndicator
            size="large"
            color={AZUL}
          />

          <Text style={styles.info}>
            Carregando fotografias...
          </Text>

          {progresso.total > 0 && (

            <>

              <Text style={styles.progressoTexto}>

                {progresso.atual} de{' '}
                {progresso.total} fotografias

              </Text>

              <View style={styles.barraProgresso}>

                <View
                  style={[
                    styles.barraPreenchimento,
                    {
                      width: `${percentual}%`,
                    },
                  ]}
                />

              </View>

              <Text style={styles.percentual}>
                {percentual}%
              </Text>

            </>

          )}

        </View>

      ) : erro ? (

        /* ERRO GERAL */

        <View style={styles.centro}>

          <Ionicons
            name="alert-circle-outline"
            size={35}
            color="#dc2626"
          />

          <Text style={styles.erro}>
            {erro}
          </Text>

          <TouchableOpacity
            style={styles.botaoTentar}
            onPress={atualizarGaleria}
          >

            <Ionicons
              name="refresh-outline"
              size={18}
              color="#fff"
            />

            <Text style={styles.botaoTentarTexto}>
              Tentar novamente
            </Text>

          </TouchableOpacity>

        </View>

      ) : fotos.length === 0 ? (

        /* GALERIA VAZIA */

        <View style={styles.centro}>

          <Ionicons
            name="images-outline"
            size={35}
            color="#94a3b8"
          />

          <Text style={styles.vazio}>
            Nenhuma fotografia cadastrada.
          </Text>

        </View>

      ) : (

        /* GALERIA DE FOTOGRAFIAS */

        <>

          <Text style={styles.contador}>

            {fotos.length}{' '}

            {fotos.length === 1
              ? 'fotografia cadastrada'
              : 'fotografias cadastradas'}

          </Text>

          {quantidadeErros > 0 && (

            <View style={styles.aviso}>

              <Ionicons
                name="warning-outline"
                size={20}
                color="#b45309"
              />

              <Text style={styles.avisoTexto}>

                {quantidadeErros}{' '}

                {quantidadeErros === 1
                  ? 'fotografia apresentou falha.'
                  : 'fotografias apresentaram falha.'}

                {' '}Toque para visualizar os detalhes
                ou atualize a galeria.

              </Text>

            </View>

          )}

          <View style={styles.grade}>

            {fotos.map(item => (

              <TouchableOpacity

                key={item.foto.id}

                onPress={() => abrirFoto(item)}

                activeOpacity={0.8}

                accessibilityLabel={
                  item.foto.nomeArquivo
                }
              >

                {item.fonte && !item.erro ? (

                  <Image

                    source={item.fonte}

                    style={styles.miniatura}

                    resizeMode="cover"

                    onError={evento => {

                      tratarErroImagem(
                        item.foto.id,
                        evento.nativeEvent.error
                      );

                    }}

                  />

                ) : (

                  <View style={styles.miniaturaErro}>

                    <Ionicons
                      name="image-outline"
                      size={28}
                      color="#dc2626"
                    />

                    <Text
                      style={styles.miniaturaErroTexto}
                    >
                      Falha ao carregar
                    </Text>

                  </View>

                )}

              </TouchableOpacity>

            ))}

          </View>

        </>

      )}

      {/* ======================================
          VISUALIZAÇÃO AMPLIADA
      ====================================== */}

      <Modal

        visible={selecionada !== null}

        transparent

        animationType="fade"

        onRequestClose={fecharFoto}
      >

        <View style={styles.modal}>

          <TouchableOpacity
            style={styles.fechar}
            onPress={fecharFoto}
            accessibilityLabel="Fechar fotografia"
          >

            <Ionicons
              name="close"
              size={30}
              color="#fff"
            />

          </TouchableOpacity>

          {selecionada && (

            <>

              {selecionada.fonte &&
              !selecionada.erro &&
              !erroAmpliacao ? (

                <Image

                  source={selecionada.fonte}

                  style={styles.imagemGrande}

                  resizeMode="contain"

                  onError={evento => {

                    const mensagem =
                      evento.nativeEvent.error ||
                      'Não foi possível ampliar a fotografia.';

                    console.warn(
                      'Erro ao ampliar fotografia:',
                      mensagem
                    );

                    setErroAmpliacao(mensagem);

                  }}

                />

              ) : (

                <View style={styles.erroModal}>

                  <Ionicons
                    name="alert-circle-outline"
                    size={55}
                    color="#f87171"
                  />

                  <Text style={styles.erroModalTitulo}>
                    Fotografia indisponível
                  </Text>

                  <Text style={styles.erroModalTexto}>

                    {erroAmpliacao ||
                      selecionada.erro ||
                      'Não foi possível carregar a fotografia.'}

                  </Text>

                  <Text style={styles.identificadorFoto}>
                    Fotografia #{selecionada.foto.id}
                  </Text>

                  <TouchableOpacity
                    style={styles.botaoTentar}
                    onPress={atualizarGaleria}
                  >

                    <Ionicons
                      name="refresh-outline"
                      size={18}
                      color="#fff"
                    />

                    <Text style={styles.botaoTentarTexto}>
                      Tentar novamente
                    </Text>

                  </TouchableOpacity>

                </View>

              )}

              <Text style={styles.legenda}>

                {selecionada.foto.descricao ||
                  selecionada.foto.nomeArquivo}

              </Text>

              <Text style={styles.usuario}>

                Enviada por:{' '}

                {selecionada.foto.usuarioEnvioNome ||
                  'Não identificado'}

              </Text>

              <Text style={styles.usuario}>
                Enviada em: {formatarDataEnvio(selecionada.foto.dataEnvio)}
              </Text>

            </>

          )}

        </View>

      </Modal>

    </View>

  );
}

// ==========================================
// ESTILOS
// ==========================================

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
    flex: 1,
  },

  botaoAtualizar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },

  centro: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },

  info: {
    color: '#64748b',
    marginTop: 10,
    fontSize: 13,
  },

  progressoTexto: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 12,
  },

  barraProgresso: {
    width: '85%',
    height: 8,
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    overflow: 'hidden',
    marginTop: 12,
  },

  barraPreenchimento: {
    height: '100%',
    backgroundColor: AZUL,
    borderRadius: 10,
  },

  percentual: {
    color: AZUL,
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 8,
  },

  contador: {
    color: '#64748b',
    marginBottom: 12,
    fontSize: 13,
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

  miniaturaErro: {
    width: 92,
    height: 92,
    borderRadius: 10,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
  },

  miniaturaErroTexto: {
    color: '#dc2626',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 5,
  },

  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },

  avisoTexto: {
    flex: 1,
    color: '#92400e',
    fontSize: 12,
  },

  vazio: {
    color: '#64748b',
    marginTop: 10,
    textAlign: 'center',
  },

  erro: {
    color: '#dc2626',
    textAlign: 'center',
    marginTop: 10,
  },

  botaoTentar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AZUL,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 15,
  },

  botaoTentarTexto: {
    color: '#fff',
    fontWeight: 'bold',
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
    backgroundColor: 'rgba(255,255,255,0.12)',
    padding: 8,
    borderRadius: 25,
  },

  imagemGrande: {
    width: '100%',
    height: '70%',
  },

  legenda: {
    color: '#fff',
    marginTop: 15,
    textAlign: 'center',
    fontSize: 15,
  },

  usuario: {
    color: '#cbd5e1',
    marginTop: 8,
    textAlign: 'center',
    fontSize: 13,
  },

  erroModal: {
    width: '100%',
    maxWidth: 450,
    alignItems: 'center',
    padding: 25,
  },

  erroModalTitulo: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 20,
    marginTop: 15,
    textAlign: 'center',
  },

  erroModalTexto: {
    color: '#cbd5e1',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
  },

  identificadorFoto: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 10,
  },

});
