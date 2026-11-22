
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'infra_system_token';

// ==========================================
// SALVAR TOKEN JWT
// ==========================================

export async function salvarToken(
  token: string
): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage === 'undefined') {
      throw new Error(
        'Armazenamento da sessão indisponível.'
      );
    }

    sessionStorage.setItem(TOKEN_KEY, token);
    return;
  }

  await SecureStore.setItemAsync(
    TOKEN_KEY,
    token
  );
}

// ==========================================
// OBTER TOKEN JWT
// ==========================================

export async function obterToken():
  Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }

    return sessionStorage.getItem(TOKEN_KEY);
  }

  return await SecureStore.getItemAsync(
    TOKEN_KEY
  );
}

// ==========================================
// REMOVER TOKEN JWT - LOGOUT
// ==========================================

export async function removerToken():
  Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_KEY);
    }

    return;
  }

  await SecureStore.deleteItemAsync(
    TOKEN_KEY
  );
}
