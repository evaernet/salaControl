import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { colors, radius, shadow } from '@/constants/theme';
import type { Evolucion } from '@/types/paciente';
import { fechaLegible } from '@/utils/fechas';

interface EvolucionesProps {
  evoluciones: Evolucion[];
  // Solo el médico escribe, y solo si sigue internado.
  puedeEscribir: boolean;
  onNueva: () => void;
}

// Evoluciones del médico, de la más nueva a la más vieja.
export function Evoluciones({ evoluciones, puedeEscribir, onNueva }: EvolucionesProps) {
  const [todas, setTodas] = useState(false);
  const visibles = todas ? evoluciones : evoluciones.slice(0, 2);

  return (
    <View style={styles.card}>
      <Text style={styles.titulo}>Evolución</Text>
      {evoluciones.length === 0 ? <Text style={styles.vacio}>Todavía no hay evoluciones.</Text> : null}

      {visibles.map((e) => (
        <View key={e.id} style={styles.item}>
          <Text style={styles.fecha}>
            {fechaLegible(e.fecha)}
            {e.user ? ` · Dr/a. ${e.user.apellido}` : ''}
          </Text>
          <Text style={styles.texto}>{e.texto}</Text>
        </View>
      ))}

      {evoluciones.length > 2 ? (
        <Pressable onPress={() => setTodas(!todas)} hitSlop={8}>
          <Text style={styles.verMas}>{todas ? 'Ver menos' : `Ver las ${evoluciones.length} evoluciones`}</Text>
        </Pressable>
      ) : null}

      {puedeEscribir ? <Button title="Nueva evolución" variant="outline" icon="document-text-outline" onPress={onNueva} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius,
    padding: 16,
    ...shadow,
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  vacio: {
    color: colors.muted,
  },
  item: {
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
  },
  fecha: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brand,
  },
  texto: {
    fontSize: 15,
    color: colors.text,
  },
  verMas: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brand,
  },
});
