import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { parseApiError } from '@/api/errors';
import { Alertas } from '@/components/pacientes/Alertas';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { colors, radius, shadow } from '@/constants/theme';
import { pacienteService } from '@/services/pacienteService';
import type { Paciente } from '@/types/paciente';
import { aFechaHora, diaDeInternacion, edad, UN_DIA } from '@/utils/fechas';
import { estaActiva } from '@/utils/medicacion';
import { grados } from '@/utils/numeros';

// El médico escribe la evolución con los datos del día a la vista.
export default function EvolucionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    pacienteService
      .get(Number(id))
      .then(setPaciente)
      .catch((e) => setError(parseApiError(e).message));
  }, [id]);

  if (!paciente) {
    return error ? (
      <Screen edges={['bottom']}>
        <ErrorBanner message={error} />
      </Screen>
    ) : (
      <LoadingScreen />
    );
  }

  // Lo de las últimas 24 horas.
  const desde = Date.now() - UN_DIA;
  const controles = (paciente.controles ?? []).filter((c) => aFechaHora(c.fecha).getTime() >= desde);
  const medicaciones = (paciente.medicaciones ?? []).filter(estaActiva);

  async function guardar() {
    if (!texto.trim()) {
      setError('Escribí la evolución.');
      return;
    }

    setError(null);
    setGuardando(true);
    try {
      await pacienteService.escribirEvolucion(Number(id), texto.trim());
      router.back();
    } catch (e) {
      setError(parseApiError(e).message);
      setGuardando(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <View style={styles.card}>
        <Text style={styles.nombre}>
          {paciente.apellido}, {paciente.nombre}
        </Text>
        <Text style={styles.detalle}>
          {edad(paciente.fecha_nacimiento)} · Día {diaDeInternacion(paciente.fecha_ingreso)} de internación · {paciente.diagnostico}
        </Text>
      </View>

      <Alertas alertas={paciente.alertas} />

      <View style={styles.card}>
        <Text style={styles.titulo}>Datos de las últimas 24 horas</Text>
        <Text style={styles.subtitulo}>Temperatura</Text>
        <Text style={styles.detalle}>
          {controles.length > 0
            ? controles.map((c) => `${c.fecha.slice(11, 16)} ${grados(c.temperatura)}`).join(' · ')
            : 'Sin controles.'}
        </Text>
        <Text style={styles.subtitulo}>Medicación</Text>
        {medicaciones.length === 0 ? <Text style={styles.detalle}>Sin medicación.</Text> : null}
        {medicaciones.map((m) => {
          const dadas = (m.agenda ?? []).filter((d) => d.estado === 'administrada').length;
          const noDadas = (m.agenda ?? []).filter((d) => d.estado === 'rechazada' || d.estado === 'suspendida').length;
          return (
            <Text key={m.id} style={styles.detalle}>
              {m.nombre} {m.dosis} cada {m.cada_horas} h · {dadas} dadas{noDadas ? ` · ${noDadas} sin dar` : ''}
            </Text>
          );
        })}
      </View>

      <ErrorBanner message={error} />
      <TextField
        label="Evolución"
        value={texto}
        onChangeText={setTexto}
        multiline
        placeholder="Cómo pasó el día, examen físico, conducta..."
        autoCapitalize="sentences"
        autoCorrect
      />
      <Button title="Guardar evolución" icon="checkmark" onPress={guardar} loading={guardando} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: radius,
    padding: 16,
    ...shadow,
  },
  nombre: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  subtitulo: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  detalle: {
    fontSize: 14,
    color: colors.textSoft,
  },
});
