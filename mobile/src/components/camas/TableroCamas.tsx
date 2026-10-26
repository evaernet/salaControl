import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { parseApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Opciones } from '@/components/ui/Opciones';
import { colors, radius, shadow } from '@/constants/theme';
import { salaService } from '@/services/salaService';
import type { Cama, Sala } from '@/types/sala';

import { CamaCard } from './CamaCard';

// Tablero de la sala: un resumen arriba y una tarjeta por cama.
// Si el usuario puede ver varias salas, elige cuál mirar.
export function TableroCamas() {
  const [salas, setSalas] = useState<Sala[] | null>(null);
  const [salaId, setSalaId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    salaService
      .list()
      .then((datos) => {
        setSalas(datos);
        setError(null);
      })
      .catch((e) => setError(parseApiError(e).message));
  }, []);

  // Se recarga cada vez que se vuelve a la pantalla (por ejemplo, después de internar).
  useFocusEffect(cargar);

  if (error) return <ErrorBanner message={error} />;
  if (!salas) return null;

  if (salas.length === 0) {
    return <Text style={styles.empty}>Todavía no hay salas cargadas. Las crea el administrador.</Text>;
  }

  const sala = salas.find((s) => s.id === salaId) ?? salas[0];
  const camas = [...(sala.camas ?? [])].sort((a, b) => a.numero - b.numero);

  return (
    <View style={styles.sala}>
      {salas.length > 1 ? (
        <Opciones
          label="Sala"
          opciones={salas.map((s) => ({ valor: s.id, texto: s.nombre }))}
          valor={sala.id}
          onChange={setSalaId}
        />
      ) : (
        <Text style={styles.salaNombre}>Sala {sala.nombre}</Text>
      )}
      <Resumen camas={camas} />
      {camas.map((cama) => (
        <CamaCard key={cama.id} cama={cama} sala={sala.nombre} onCambio={cargar} />
      ))}
    </View>
  );
}

function Resumen({ camas }: { camas: Cama[] }) {
  const ocupadas = camas.filter((c) => c.paciente).length;
  const libres = camas.filter((c) => !c.paciente && c.estado === 'libre').length;
  const otras = camas.length - ocupadas - libres;

  return (
    <View style={styles.resumen}>
      <Numero valor={ocupadas} texto="Ocupadas" color={colors.brand} />
      <Numero valor={libres} texto="Libres" color={colors.success} />
      <Numero valor={otras} texto="Sin usar" color={colors.accent} />
    </View>
  );
}

function Numero({ valor, texto, color }: { valor: number; texto: string; color: string }) {
  return (
    <View style={styles.numero}>
      <Text style={[styles.numeroValor, { color }]}>{valor}</Text>
      <Text style={styles.numeroTexto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sala: {
    gap: 10,
  },
  salaNombre: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  resumen: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  numero: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius,
    paddingVertical: 10,
    ...shadow,
  },
  numeroValor: {
    fontSize: 26,
    fontWeight: '800',
  },
  numeroTexto: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  empty: {
    textAlign: 'center',
    color: colors.muted,
    marginVertical: 12,
  },
});
