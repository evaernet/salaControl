import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { parseApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Screen } from '@/components/ui/Screen';
import { colors, radius, shadow } from '@/constants/theme';
import { salaService } from '@/services/salaService';
import type { Paciente } from '@/types/paciente';
import type { Cama, Sala } from '@/types/sala';

interface ConAvisos {
  sala: Sala;
  cama: Cama;
  paciente: Paciente;
}

// Todos los avisos de la sala juntos: fiebre, controles atrasados, dosis sin registrar...
export default function AvisosScreen() {
  const router = useRouter();
  const [lista, setLista] = useState<ConAvisos[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    salaService
      .list()
      .then((salas) => {
        const conAvisos: ConAvisos[] = [];
        for (const sala of salas) {
          for (const cama of sala.camas ?? []) {
            if (cama.paciente && cama.paciente.alertas.length > 0) conAvisos.push({ sala, cama, paciente: cama.paciente });
          }
        }
        // Primero los que tienen más avisos.
        conAvisos.sort((a, b) => b.paciente.alertas.length - a.paciente.alertas.length || a.cama.numero - b.cama.numero);
        setLista(conAvisos);
        setError(null);
      })
      .catch((e) => setError(parseApiError(e).message));
  }, []);

  useFocusEffect(cargar);

  return (
    <Screen edges={['bottom']}>
      <ErrorBanner message={error} />
      {lista && lista.length === 0 ? (
        <View style={styles.todoBien}>
          <Ionicons name="checkmark-circle" size={40} color={colors.success} />
          <Text style={styles.todoBienTexto}>No hay avisos. Todo al día.</Text>
        </View>
      ) : null}

      {lista?.map(({ sala, cama, paciente }) => (
        <Pressable
          key={paciente.id}
          onPress={() => router.push({ pathname: '/sala/paciente/[id]', params: { id: paciente.id } })}
          style={({ pressed }) => [styles.card, pressed && styles.presionado]}
        >
          <Text style={styles.cama}>
            Cama {cama.numero}
            {sala.nombre ? ` · ${sala.nombre}` : ''}
          </Text>
          <Text style={styles.nombre}>
            {paciente.apellido}, {paciente.nombre}
          </Text>
          {paciente.alertas.map((a) => (
            <View key={a} style={styles.fila}>
              <Ionicons name="warning" size={16} color={colors.danger} />
              <Text style={styles.alerta}>{a}</Text>
            </View>
          ))}
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: radius,
    borderLeftWidth: 5,
    borderLeftColor: colors.danger,
    padding: 14,
    ...shadow,
  },
  presionado: {
    opacity: 0.7,
  },
  cama: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brand,
  },
  nombre: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  alerta: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.danger,
  },
  todoBien: {
    alignItems: 'center',
    gap: 8,
    marginTop: 40,
  },
  todoBienTexto: {
    fontSize: 16,
    color: colors.textSoft,
  },
});
