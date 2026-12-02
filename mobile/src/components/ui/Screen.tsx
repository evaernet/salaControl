import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import { colors, spacing } from '@/constants/theme';

interface ScreenProps {
  children: ReactNode;
  // Franja azul de arriba (login y paneles). Llega hasta debajo de la barra de estado.
  header?: ReactNode;
  // Las pantallas que ya tienen la barra de título arriba pasan solo ['bottom'].
  edges?: Edge[];
  contentStyle?: ViewStyle;
}

// Base de todas las pantallas: márgenes seguros, scroll y teclado.
export function Screen({ children, header, edges = ['top', 'bottom'], contentStyle }: ScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.safe} edges={header ? ['bottom'] : edges}>
      {header ? <View style={[styles.header, { paddingTop: insets.top + spacing.xl }]}>{header}</View> : null}
      {/* En Android la app va debajo del teclado (pantalla completa), así que también hay que correrla. */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
});
