
import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';

// Usuário fixo para testar o login
const usuarioFixo = {
  email: 'admin@gmail.com',
  senha: '123456',
};

// Exibe mensagens no navegador e no celular
function mostrarMensagem(titulo: string, mensagem: string) {
  if (Platform.OS === 'web') {
    window.alert(`${titulo}: ${mensagem}`);
  } else {
    Alert.alert(titulo, mensagem);
  }
}

export default function LoginScreen() {

  // Dados digitados pelo usuário
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  // Controla a visibilidade da senha
  const [mostrarSenha, setMostrarSenha] = useState(false);

  // Função responsável pela validação do login
  function fazerLogin() {

    // Verifica se os campos estão vazios
    if (email.trim() === '' || senha.trim() === '') {
      mostrarMensagem(
        'Atenção',
        'Preencha o e-mail e a senha.'
      );
      return;
    }

    // Compara os dados com o usuário fixo
    if (
      email.trim().toLowerCase() === usuarioFixo.email &&
      senha === usuarioFixo.senha
    ) {
      mostrarMensagem(
        'Sucesso',
        'Login realizado com sucesso!'
      );

    } else {
      mostrarMensagem(
        'Erro',
        'E-mail ou senha incorretos!'
      );
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.conteudo}
        keyboardShouldPersistTaps="handled"
      >

        {/* LOGO E TÍTULO */}
        <View style={styles.cabecalho}>

          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.logoImagem}
            resizeMode="contain"
          />
          <Text style={styles.titulo}>
            Bem-vindo(a)!
          </Text>

          <Text style={styles.subtitulo}>
            Infra System
          </Text>

        </View>

        {/* FORMULÁRIO */}
        <View style={styles.formulario}>

          {/* E-MAIL */}
          <Text style={styles.label}>
            E-mail
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Digite seu e-mail"
            placeholderTextColor="#94A3B8"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />

          {/* SENHA */}
          <Text style={styles.label}>
            Senha
          </Text>

          <View style={styles.campoSenha}>

            <TextInput
              style={styles.inputSenha}
              placeholder="Digite sua senha"
              placeholderTextColor="#94A3B8"
              secureTextEntry={!mostrarSenha}
              value={senha}
              onChangeText={setSenha}
            />

            {/* MOSTRAR OU OCULTAR SENHA */}
            <TouchableOpacity
              onPress={() => setMostrarSenha(!mostrarSenha)}
            >
              <Text style={styles.olho}>
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </Text>
            </TouchableOpacity>

          </View>

          {/* ESQUECEU A SENHA */}
          <TouchableOpacity
            style={styles.esqueceuSenha}
            onPress={() =>
              mostrarMensagem(
                'Aviso',
                'Recuperação de senha ainda não disponível.'
              )
            }
          >
            <Text style={styles.link}>
              Esqueceu a senha?
            </Text>
          </TouchableOpacity>

          {/* BOTÃO ENTRAR */}
          <TouchableOpacity
            style={styles.botaoEntrar}
            onPress={fazerLogin}
            activeOpacity={0.8}
          >
            <Text style={styles.textoBotao}>
              Entrar →
            </Text>
          </TouchableOpacity>

          {/* SEPARADOR */}
          <Text style={styles.separador}>
            ou
          </Text>

          {/* LOGIN GOOGLE */}
          <TouchableOpacity
            style={styles.botaoGoogle}
            onPress={() =>
              mostrarMensagem(
                'Aviso',
                'Login com Google ainda não disponível.'
              )
            }
          >
            <Text style={styles.textoGoogle}>
              Entrar com Google
            </Text>
          </TouchableOpacity>

        </View>

        {/* RODAPÉ */}
        <View style={styles.rodape}>

          <Text style={styles.textoRodape}>
            Não tem uma conta?{' '}
          </Text>

          <TouchableOpacity
            onPress={() =>
              mostrarMensagem(
                'Aviso',
                'Cadastro ainda não disponível.'
              )
            }
          >
            <Text style={styles.link}>
              Cadastre-se
            </Text>
          </TouchableOpacity>

        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ESTILIZAÇÃO
const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#0B1930',
  },

  conteudo: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingVertical: 50,
  },

  cabecalho: {
    alignItems: 'center',
    marginBottom: 50,
  },

  logo: {
    fontSize: 65,
    color: '#2583FF',
    marginBottom: 20,
  },

  titulo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 12,
  },

  subtitulo: {
    fontSize: 16,
    color: '#A7B5C9',
  },

  formulario: {
    width: '100%',
  },

  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 10,
  },

  input: {
    backgroundColor: '#192C46',
    borderWidth: 1,
    borderColor: '#344860',
    borderRadius: 12,
    height: 55,
    paddingHorizontal: 18,
    color: '#FFFFFF',
    fontSize: 16,
    marginBottom: 22,
  },

  campoSenha: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#192C46',
    borderWidth: 1,
    borderColor: '#344860',
    borderRadius: 12,
    marginBottom: 15,
  },

  inputSenha: {
    flex: 1,
    height: 55,
    paddingHorizontal: 18,
    color: '#FFFFFF',
    fontSize: 16,
  },

  olho: {
    color: '#4194FF',
    paddingHorizontal: 12,
    fontSize: 13,
  },

  esqueceuSenha: {
    alignItems: 'flex-end',
    marginBottom: 35,
  },

  link: {
    color: '#4194FF',
    fontSize: 14,
    fontWeight: '600',
  },

  botaoEntrar: {
    backgroundColor: '#237BFA',
    height: 58,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  textoBotao: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },

  separador: {
    color: '#94A3B8',
    textAlign: 'center',
    marginVertical: 28,
  },

  botaoGoogle: {
    height: 55,
    borderWidth: 1,
    borderColor: '#A7B5C9',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  textoGoogle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  rodape: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 55,
  },

  textoRodape: {
    color: '#A7B5C9',
    fontSize: 14,
  },

  logoImagem: {
  width: 120,
  height: 120,
  alignSelf: 'center',
  marginBottom: 20,
},

});