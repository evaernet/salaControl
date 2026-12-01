import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, shadow } from '@/constants/theme';

const ACCESOS: { texto: string; icono: ComponentProps<typeof Ionicons>['name']; ruta: Href; color: string }[] = [
  { texto: 'Avisos', icono: 'notifications', ruta: '/sala/avisos', color: colors.danger },
  { texto: 'Pase de guardia', icono: 'swap-horizontal', ruta: '/sala/pase', color: colors.brand },
  { texto: 'Buscar', icono: 'search', ruta: '/sala/buscar', color: colors.success },
];

// Botones de arriba del tablero.
export function Accesos() {
  const router = useRouter();

  return (
    <View style={styles.fila}>
      {ACCESOS.map((a) => (
        <Pressable
          key={a.texto}
          accessibilityRole="button"
          onPress={() => router.push(a.ruta)}
          style={({ pressed }) => [styles.boton, pressed && styles.presionado]}
        >
          <Ionicons name={a.icono} size={24} color={a.color} />
          <Text style={styles.texto}>{a.texto}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    gap: 10,
  },
  boton: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: radius,
    paddingVertical: 12,
    ...shadow,
  },
  presionado: {
    opacity: 0.7,
  },
  texto: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
});
