import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { parseApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Opciones } from '@/components/ui/Opciones';
import { TextField } from '@/components/ui/TextField';
import { GRAVEDADES, GRAVEDADES_LISTA } from '@/constants/pase';
import { colors, radius, shadow } from '@/constants/theme';
import { pacienteService } from '@/services/pacienteService';
import type { Gravedad, Paciente } from '@/types/paciente';
import { diaDeInternacion, edad } from '@/utils/fechas';
import { grados } from '@/utils/numeros';
import { dosisPendientes } from '@/utils/pase';

interface PaseTarjetaProps {
  paciente: Paciente;
  esMedico: boolean;
  onCambio: () => void;
}

// Un paciente en el pase de guardia.
export function PaseTarjeta({ paciente, esMedico, onCambio }: PaseTarjetaProps) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const gravedad = GRAVEDADES[paciente.gravedad];
  const temperaturas = (paciente.controles ?? []).map((c) => `${c.fecha.slice(11, 16)} ${grados(c.temperatura)}`);
  const pendientesDosis = dosisPendientes(paciente);

  // Cualquier error de la API se muestra en la tarjeta.
  async function intentar(accion: () => Promise<unknown>) {
    try {
      await accion();
      setError(null);
      onCambio();
    } catch (e) {
      setError(parseApiError(e).message);
    }
  }

  async function agregar() {
    if (!nuevo.trim()) return;
    await intentar(() => pacienteService.agregarPendiente(paciente.id, nuevo.trim()));
    setNuevo('');
  }

  return (
    <View style={[styles.card, { borderLeftColor: gravedad.color }]}>
      <Pressable onPress={() => router.push({ pathname: '/sala/paciente/[id]', params: { id: paciente.id } })}>
        <View style={styles.encabezado}>
          <Text style={styles.cama}>Cama {paciente.cama?.numero}</Text>
          <Text style={[styles.gravedad, { backgroundColor: gravedad.color }]}>{gravedad.label}</Text>
        </View>
        <Text style={styles.nombre}>
          {paciente.apellido}, {paciente.nombre} · {edad(paciente.fecha_nacimiento)}
        </Text>
        <Text style={styles.detalle}>
          {paciente.diagnostico} · Día {diaDeInternacion(paciente.fecha_ingreso)}
        </Text>
      </Pressable>

      {paciente.alergias ? <Text style={styles.alerta}>Alergias: {paciente.alergias}</Text> : null}
      {paciente.alertas.map((a) => (
        <Text key={a} style={styles.alerta}>
          ⚠ {a}
        </Text>
      ))}

      <Linea titulo="Temperatura 24 h" valor={temperaturas.join(' · ') || 'Sin controles'} />
      <Linea titulo="Medicación pendiente" valor={pendientesDosis.join(', ') || 'Nada pendiente'} />
      {paciente.ultima_evolucion ? <Linea titulo="Última evolución" valor={paciente.ultima_evolucion.texto} /> : null}
      <Linea titulo="Si empeora" valor={paciente.contingencia || '—'} />

      <Text style={styles.lineaTitulo}>Pendientes</Text>
      {(paciente.pendientes ?? []).length === 0 ? <Text style={styles.detalle}>Sin pendientes.</Text> : null}
      {(paciente.pendientes ?? []).map((t) => (
        <View key={t.id} style={styles.pendiente}>
          <Pressable
            onPress={() => intentar(() => pacienteService.marcarPendiente(t.id, !t.hecho))}
            style={styles.tilde}
            hitSlop={6}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: t.hecho }}
          >
            <Ionicons name={t.hecho ? 'checkbox' : 'square-outline'} size={22} color={t.hecho ? colors.success : colors.muted} />
            <Text style={[styles.pendienteTexto, t.hecho && styles.hecho]}>{t.texto}</Text>
          </Pressable>
          {esMedico ? (
            <Pressable onPress={() => intentar(() => pacienteService.borrarPendiente(t.id))} hitSlop={8}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          ) : null}
        </View>
      ))}

      <ErrorBanner message={error} />

      {esMedico ? (
        editando ? (
          <EditarPase
            paciente={paciente}
            onListo={() => {
              setEditando(false);
              onCambio();
            }}
          />
        ) : (
          <>
            <View style={styles.agregar}>
              <View style={styles.flex}>
                <TextField label="Nuevo pendiente" value={nuevo} onChangeText={setNuevo} placeholder="Ej: control de hemograma" onSubmitEditing={agregar} />
              </View>
              <Pressable onPress={agregar} style={styles.mas} accessibilityLabel="Agregar pendiente">
                <Ionicons name="add" size={24} color={colors.white} />
              </Pressable>
            </View>
            <Button title="Gravedad y qué hacer si empeora" variant="outline" icon="create-outline" onPress={() => setEditando(true)} />
          </>
        )
      ) : null}
    </View>
  );
}

function EditarPase({ paciente, onListo }: { paciente: Paciente; onListo: () => void }) {
  const [gravedad, setGravedad] = useState<Gravedad>(paciente.gravedad);
  const [contingencia, setContingencia] = useState(paciente.contingencia ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    try {
      await pacienteService.actualizarPase(paciente.id, gravedad, contingencia.trim());
      onListo();
    } catch (e) {
      setError(parseApiError(e).message);
      setGuardando(false);
    }
  }

  return (
    <View style={styles.editar}>
      <ErrorBanner message={error} />
      <Opciones
        label="Gravedad"
        opciones={GRAVEDADES_LISTA.map((g) => ({ valor: g, texto: GRAVEDADES[g].label, color: GRAVEDADES[g].color }))}
        valor={gravedad}
        onChange={setGravedad}
      />
      <TextField
        label="Si empeora"
        value={contingencia}
        onChangeText={setContingencia}
        multiline
        placeholder="Ej: si T° > 39 dar paracetamol y avisar a guardia"
        autoCapitalize="sentences"
        maxLength={300}
      />
      <Button title="Guardar" icon="checkmark" onPress={guardar} loading={guardando} />
    </View>
  );
}

function Linea({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <View>
      <Text style={styles.lineaTitulo}>{titulo}</Text>
      <Text style={styles.detalle}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius,
    borderLeftWidth: 5,
    padding: 14,
    ...shadow,
  },
  encabezado: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cama: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.brand,
  },
  gravedad: {
    overflow: 'hidden',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },
  nombre: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  detalle: {
    fontSize: 14,
    color: colors.textSoft,
  },
  alerta: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
  lineaTitulo: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  pendiente: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tilde: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pendienteTexto: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
  },
  hecho: {
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  agregar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
  mas: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
    backgroundColor: colors.brand,
  },
  editar: {
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
  },
});
