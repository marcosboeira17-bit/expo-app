
import { useEffect, useRef, useState } from 'react';

import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import {
  salvarToken,
  obterToken,
  removerToken,
  buscarPerfilUsuario,
  SessaoInvalidaError,
} from '../services/auth';

// ==========================================
// CONFIGURAÇÃO DA API
// ==========================================

const API_URL =
  'https://marcosboeira-001-site1.ltempurl.com';

// ==========================================
// MODELO DE RESPOSTA DO LOGIN
// ==========================================

type LoginResponse = {
  token: string;
  expiracao: string;
  usuario: {
    id: number;
    nome: string;
    email: string;
    funcao: string;
    administrador: boolean;
  };
};

// ==========================================
// ALERTAS COMPATÍVEIS COM WEB E ANDROID
// ==========================================

function mostrarAlerta(
  titulo: string,
  mensagem: string
) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.alert(`${titulo}\n\n${mensagem}`);
    }
  } else {
    Alert.alert(titulo, mensagem);
  }
}

// ==========================================
// TELA DE LOGIN
// ==========================================

export default function LoginScreen() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] =
    useState(false);
  const [carregando, setCarregando] =
    useState(false);

  // Impede múltiplas requisições simultâneas
  const loginEmAndamento = useRef(false);

  // Enquanto confere se já existe um login salvo no aparelho
  const [verificandoSessao, setVerificandoSessao] =
    useState(true);

  // ==========================================
  // LOGIN SALVO: ENTRA DIRETO SE O TOKEN AINDA VALE
  // ==========================================

  useEffect(() => {
    let ativo = true;

    async function verificarSessao() {
      try {
        const token = await obterToken();
        if (!token) return;

        // Confere na API se o token ainda é válido
        // e se o usuário continua ativo.
        await buscarPerfilUsuario();
        if (ativo) router.replace('/home');
      } catch (erro) {
        if (erro instanceof SessaoInvalidaError) {
          // Token vencido ou usuário desativado: pede login de novo.
          await removerToken().catch(() => undefined);
        } else if (ativo) {
          // Sem internet ou servidor fora do ar: mantém o login salvo
          // e abre a home, que mostra o erro de conexão.
          router.replace('/home');
        }
      } finally {
        if (ativo) setVerificandoSessao(false);
      }
    }

    void verificarSessao();
    return () => {
      ativo = false;
    };
  }, [router]);

  // ==========================================
  // FUNÇÃO DE LOGIN
  // ==========================================

  async function entrar() {
    if (loginEmAndamento.current) {
      return;
    }

    if (!email.trim() || !senha.trim()) {
      mostrarAlerta(
        'Atenção',
        'Informe seu e-mail e senha.'
      );
      return;
    }

    loginEmAndamento.current = true;
    setCarregando(true);

    try {
      // 1. ENVIAR CREDENCIAIS PARA A API

      const resposta = await fetch(
        `${API_URL}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            email: email.trim(),
            senha,
          }),
        }
      );

      // 2. VALIDAR RESPOSTA HTTP

      if (resposta.status === 401) {
        mostrarAlerta(
          'Acesso negado',
          'E-mail ou senha incorretos.'
        );
        return;
      }

      if (resposta.status === 429) {
        mostrarAlerta(
          'Muitas tentativas',
          'Aguarde alguns minutos antes de tentar novamente.'
        );
        return;
      }

      if (resposta.status === 403) {
        mostrarAlerta(
          'Acesso negado',
          'Seu usuário não possui permissão.'
        );
        return;
      }

      if (!resposta.ok) {
        throw new Error(
          `Erro HTTP ${resposta.status}`
        );
      }

      // 3. RECEBER DADOS DO LOGIN

      const dados: LoginResponse =
        await resposta.json();

      if (
        !dados.token ||
        !dados.usuario ||
        typeof dados.token !== 'string'
      ) {
        throw new Error(
          'Resposta de autenticação inválida.'
        );
      }

      // 4. SALVAR TOKEN JWT

      await salvarToken(dados.token);

      // Guarda o perfil no celular (para concluir O.S. sem internet).
      void buscarPerfilUsuario().catch(() => undefined);

      // 5. CONFIRMAR LOGIN

      console.log(
        'Login realizado com sucesso!'
      );

      console.log(
        'Usuário:',
        dados.usuario.nome
      );

      console.log(
        'Função:',
        dados.usuario.funcao
      );

      console.log(
        'Administrador:',
        dados.usuario.administrador
      );

      // Limpar senha da tela
      setSenha('');

      // 6. REDIRECIONAR PARA HOME (sem alerta de boas-vindas)

      router.replace('/home');
    } catch (erro) {
      console.error(
        'Erro ao realizar login:',
        erro
      );

      mostrarAlerta(
        'Erro ao entrar',
        erro instanceof Error
          ? erro.message
          : 'Não foi possível concluir o login. ' +
              'Verifique sua conexão.'
      );
    } finally {
      loginEmAndamento.current = false;
      setCarregando(false);
    }
  }

  // ==========================================
  // INTERFACE DO LOGIN
  // ==========================================

  if (verificandoSessao) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#0d47a1" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#f1f5f9"
      />

      <KeyboardAwareScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <View style={styles.conteudo}>

          {/* LOGOTIPO INFRA SYSTEM */}

          <View style={styles.logoContainer}>
            <Image
              source={require(
                '../../assets/images/logo.png'
              )}
              style={styles.logoImagem}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.titulo}>
            INFRA SYSTEM
          </Text>

          <Text style={styles.subtitulo}>
            Gerenciamento de Infraestrutura Óptica
          </Text>

          {/* FORMULÁRIO DE LOGIN */}

          <View style={styles.formulario}>

            {/* CAMPO E-MAIL */}

            <Text style={styles.label}>
              E-mail
            </Text>

            <View style={styles.campo}>
              <Ionicons
                name="mail-outline"
                size={21}
                color="#64748b"
              />

              <TextInput
                style={styles.input}
                placeholder="Digite seu e-mail"
                placeholderTextColor="#94a3b8"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                editable={!carregando}
              />
            </View>

            {/* CAMPO SENHA */}

            <Text style={styles.label}>
              Senha
            </Text>

            <View style={styles.campo}>
              <Ionicons
                name="lock-closed-outline"
                size={21}
                color="#64748b"
              />

              <TextInput
                style={styles.input}
                placeholder="Digite sua senha"
                placeholderTextColor="#94a3b8"
                value={senha}
                onChangeText={setSenha}
                secureTextEntry={!mostrarSenha}
                autoComplete="current-password"
                editable={!carregando}
              />

              <TouchableOpacity
                onPress={() =>
                  setMostrarSenha(!mostrarSenha)
                }
                disabled={carregando}
                accessibilityLabel={
                  mostrarSenha
                    ? 'Ocultar senha'
                    : 'Mostrar senha'
                }
              >
                <Ionicons
                  name={
                    mostrarSenha
                      ? 'eye-off-outline'
                      : 'eye-outline'
                  }
                  size={22}
                  color="#64748b"
                />
              </TouchableOpacity>
            </View>

            {/* BOTÃO ENTRAR */}

            <TouchableOpacity
              style={[
                styles.botao,
                carregando &&
                  styles.botaoDesabilitado,
              ]}
              onPress={entrar}
              disabled={carregando}
              activeOpacity={0.8}
            >
              {carregando ? (
                <ActivityIndicator
                  color="#fff"
                  size="small"
                />
              ) : (
                <View style={styles.botaoConteudo}>
                  <Text style={styles.textoBotao}>
                    ENTRAR
                  </Text>

                  <Ionicons
                    name="arrow-forward-outline"
                    size={20}
                    color="#fff"
                  />
                </View>
              )}
            </TouchableOpacity>

          </View>

          {/* RODAPÉ */}

          <Text style={styles.rodape}>
            Infra System • Gestão de Ordens de Serviço
          </Text>

        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

// ==========================================
// ESTILIZAÇÃO
// ==========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },

  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  conteudo: {
    paddingHorizontal: 28,
    paddingVertical: 35,
    alignItems: 'center',
  },

  logoContainer: {
    width: 120,
    height: 120,
    borderRadius: 28,
    overflow: 'hidden',
    marginBottom: 22,
    backgroundColor: '#020817',
    elevation: 5,
  },

  logoImagem: {
    width: '100%',
    height: '100%',
  },

  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0d47a1',
    textAlign: 'center',
    letterSpacing: 1,
  },

  subtitulo: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 35,
  },

  formulario: {
    width: '100%',
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },

  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 20,
    height: 56,
    gap: 10,
  },

  input: {
    flex: 1,
    fontSize: 16,
    color: '#0f172a',
  },

  botao: {
    backgroundColor: '#0d47a1',
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    elevation: 3,
  },

  botaoConteudo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  botaoDesabilitado: {
    opacity: 0.7,
  },

  textoBotao: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  rodape: {
    marginTop: 45,
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
  },
});
