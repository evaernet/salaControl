import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Share, StyleSheet, Text } from 'react-native';

import { parseApiError } from '@/api/errors';
import { useAuth } from '@/auth/AuthContext';
import { PaseTarjeta } from '@/components/pase/PaseTarjeta';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Opciones } from '@/components/ui/Opciones';
import { Screen } from '@/components/ui/Screen';
import { colors } from '@/constants/theme';
import { pacienteService, type Pase } from '@/services/pacienteService';
import { salaService } from '@/services/salaService';
import type { Sala } from '@/types/sala';
import { fechaLegible } from '@/utils/fechas';
import { paseEnTexto } from '@/utils/pase';

// Pase de guardia de la sala, armado con lo que ya está cargado. Primero los más graves.
export default function PaseScreen() {
  const { user } = useAuth();
  const [salas, setSalas] = useState<Sala[]>([]);
  const [salaId, setSalaId] = useState<number | null>(null);
  const [pase, setPase] = useState<Pase | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    async function traer() {
      try {
        const lista = salas.length > 0 ? salas : await salaService.list();
        setSalas(lista);
        const id = salaId ?? lista[0]?.id;
        if (!id) return;
        setSalaId(id);
        setPase(await pacienteService.pase(id));
        setError(null);
      } catch (e) {
        setError(parseApiError(e).message);
      }
    }
    traer();
  }, [salas, salaId]);

  useFocusEffect(cargar);

  async function compartir() {
    if (pase) await Share.share({ message: paseEnTexto(pase) });
  }

  return (
    <Screen edges={['bottom']}>
      <ErrorBanner message={error} />

      {salas.length > 1 ? (
        <Opciones
          label="Sala"
          opciones={salas.map((s) => ({ valor: s.id, texto: s.nombre }))}
          valor={salaId ?? 0}
          onChange={(id) => {
            setPase(null);
            setSalaId(id);
          }}
        />
      ) : null}

      {pase ? (
        <>
          <Text style={styles.generado}>
            {pase.sala.nombre} · {pase.pacientes.length} internados · {fechaLegible(pase.generado)}
          </Text>
          {pase.pacientes.length === 0 ? <Text style={styles.vacio}>No hay pacientes internados.</Text> : null}
          {pase.pacientes.map((p) => (
            <PaseTarjeta key={p.id} paciente={p} esMedico={user?.rol === 'medico'} onCambio={cargar} />
          ))}
          {pase.pacientes.length > 0 ? <Button title="Compartir el pase" icon="share-social-outline" onPress={compartir} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  generado: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSoft,
  },
  vacio: {
    textAlign: 'center',
    color: colors.muted,
    marginVertical: 12,
  },
});
