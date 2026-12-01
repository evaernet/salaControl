import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { parseApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { colors, radius, shadow } from '@/constants/theme';
import { pacienteService } from '@/services/pacienteService';
import type { Paciente } from '@/types/paciente';
import { edad, fechaLegible } from '@/utils/fechas';

// Buscar pacientes (también los dados de alta) para ver sus internaciones anteriores.
export default function BuscarScreen() {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<Paciente[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Busca un ratito después de que se deja de escribir.
  useEffect(() => {
    if (texto.trim().length < 2) {
      setResultados(null);
      return;
    }
    const espera = setTimeout(() => {
      pacienteService
        .buscar(texto.trim())
        .then((datos) => {
          setResultados(datos);
          setError(null);
        })
        .catch((e) => setError(parseApiError(e).message));
    }, 400);
    return () => clearTimeout(espera);
  }, [texto]);

  return (
    <Screen edges={['bottom']}>
      <TextField
        label="Nombre, apellido o documento"
        value={texto}
        onChangeText={setTexto}
        placeholder="Ej: Gómez o 50123456"
        autoFocus
        returnKeyType="search"
      />
      <ErrorBanner message={error} />

      {resultados && resultados.length === 0 ? <Text style={styles.vacio}>No se encontraron pacientes.</Text> : null}
      {resultados?.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => router.push({ pathname: '/sala/paciente/[id]', params: { id: p.id } })}
          style={({ pressed }) => [styles.card, pressed && styles.presionado]}
        >
          <View style={styles.fila}>
            <Text style={styles.nombre}>
              {p.apellido}, {p.nombre}
            </Text>
            <Text style={[styles.estado, { color: p.fecha_alta ? colors.muted : colors.success }]}>
              {p.fecha_alta ? 'De alta' : `Cama ${p.cama?.numero ?? ''}`}
            </Text>
          </View>
          <Text style={styles.detalle}>
            {edad(p.fecha_nacimiento)}
            {p.numero_documento ? ` · ${p.tipo_documento} ${p.numero_documento}` : ''}
          </Text>
          <Text style={styles.detalle}>
            Ingreso {fechaLegible(p.fecha_ingreso).slice(0, 10)} · {p.diagnostico}
          </Text>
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
    padding: 14,
    ...shadow,
  },
  presionado: {
    opacity: 0.7,
  },
  fila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  nombre: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  estado: {
    fontSize: 13,
    fontWeight: '700',
  },
  detalle: {
    fontSize: 14,
    color: colors.textSoft,
  },
  vacio: {
    textAlign: 'center',
    color: colors.muted,
    marginVertical: 12,
  },
});
