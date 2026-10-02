import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  function sair() {
    router.replace('/');
  }

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + Spacing.six,
          paddingBottom: insets.bottom + Spacing.six,
        },
      ]}
    >
      <ThemedView style={styles.container}>
        <ThemedView style={styles.cabecalho}>
          <ThemedText type="title">Home</ThemedText>
          <ThemedText themeColor="textSecondary">
            Bem-vindo! Você entrou com sucesso.
          </ThemedText>
        </ThemedView>

        <ThemedView style={styles.card}>
          <ThemedText type="subtitle">Início</ThemedText>
          <ThemedText themeColor="textSecondary">
            Esta é a página inicial do seu aplicativo. Você pode adicionar aqui
            seus conteúdos, opções e informações.
          </ThemedText>
        </ThemedView>

        <ThemedText type="link" onPress={sair}>
          Sair da conta
        </ThemedText>
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
  },
  container: {
    flex: 1,
    gap: Spacing.five,
  },
  cabecalho: {
    gap: Spacing.two,
    paddingVertical: Spacing.four,
  },
  card: {
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Spacing.three,
    backgroundColor: 'rgba(128, 128, 128, 0.12)',
  },
});
