import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { parseApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Opciones } from '@/components/ui/Opciones';
import { TextField } from '@/components/ui/TextField';
import { colors, radius, borde } from '@/constants/theme';
import { pacienteService } from '@/services/pacienteService';
import type { Dosis, EstadoDosis, Medicacion } from '@/types/paciente';
import { confirmar } from '@/utils/confirm';
import { aFechaHora, horaConDia } from '@/utils/fechas';
import { diaDeTratamiento, estaActiva, proximasDosis } from '@/utils/medicacion';

const VIAS = ['Oral', 'Endovenosa', 'Intramuscular', 'Subcutánea', 'Inhalatoria', 'Tópica'];
const FRECUENCIAS = [4, 6, 8, 12, 24];
const UNA_HORA = 60 * 60 * 1000;

// Cómo se muestra cada estado de una dosis.
const ESTADOS: Record<EstadoDosis, { texto: string; color: string }> = {
  pendiente: { texto: 'Pendiente', color: colors.muted },
  administrada: { texto: 'Administrada', color: colors.success },
  rechazada: { texto: 'Rechazada', color: colors.danger },
  suspendida: { texto: 'Suspendida', color: colors.accent },
};

interface MedicacionListaProps {
  pacienteId: number;
  medicaciones: Medicacion[];
  // Solo el médico indica y suspende.
  esMedico: boolean;
  internado: boolean;
  onCambio: () => void;
}

export function MedicacionLista({ pacienteId, medicaciones, esMedico, internado, onCambio }: MedicacionListaProps) {
  const [indicando, setIndicando] = useState(false);
  const activas = medicaciones.filter(estaActiva);
  const anteriores = medicaciones.filter((m) => !estaActiva(m));

  async function suspender(medicacion: Medicacion) {
    const ok = await confirmar('Suspender', `¿Suspender ${medicacion.nombre}?`, 'Suspender');
    if (!ok) return;
    await pacienteService.suspenderMedicacion(medicacion.id);
    onCambio();
  }

  return (
    <View style={styles.card}>
      <Text style={styles.titulo}>Medicación</Text>

      {activas.length === 0 ? <Text style={styles.vacio}>Sin medicación indicada.</Text> : null}
      {activas.map((m) => {
        const proximas = proximasDosis(m);
        return (
          <View key={m.id} style={styles.item}>
            <View style={styles.itemTexto}>
              <Text style={styles.nombre}>
                {m.nombre} {m.dosis}
              </Text>
              <Text style={styles.detalle}>
                {m.via} · cada {m.cada_horas} h · {diaDeTratamiento(m)}
              </Text>
              {m.agenda ? (
                m.agenda.filter(mostrarDosis).map((dosis) => (
                  <HorarioDosis
                    key={dosis.programada}
                    medicacionId={m.id}
                    dosis={dosis}
                    puedeRegistrar={internado}
                    onCambio={onCambio}
                  />
                ))
              ) : proximas.length > 0 ? (
                <Text style={styles.proximas}>Próximas dosis: {proximas.join(', ')}</Text>
              ) : null}
            </View>
            {esMedico && internado ? (
              <Pressable onPress={() => suspender(m)} hitSlop={8}>
                <Text style={styles.suspender}>Suspender</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}

      {anteriores.length > 0 ? (
        <Text style={styles.anteriores}>
          Terminadas o suspendidas: {anteriores.map((m) => m.nombre).join(', ')}
        </Text>
      ) : null}

      {esMedico && internado ? (
        indicando ? (
          <FormularioMedicacion
            pacienteId={pacienteId}
            onListo={() => {
              setIndicando(false);
              onCambio();
            }}
            onCancelar={() => setIndicando(false)}
          />
        ) : (
          <Button title="Indicar medicación" variant="outline" icon="add" onPress={() => setIndicando(true)} />
        )
      ) : null}
    </View>
  );
}

// Las ya registradas de hace más de 12 horas no hace falta verlas; las pendientes sí.
function mostrarDosis(dosis: Dosis): boolean {
  return dosis.estado === 'pendiente' || aFechaHora(dosis.programada).getTime() > Date.now() - 12 * UNA_HORA;
}

// Un horario de la medicación. Si ya es la hora y no se registró, muestra los botones.
function HorarioDosis({
  medicacionId,
  dosis,
  puedeRegistrar,
  onCambio,
}: {
  medicacionId: number;
  dosis: Dosis;
  puedeRegistrar: boolean;
  onCambio: () => void;
}) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hora = horaConDia(dosis.programada);
  const estado = ESTADOS[dosis.estado];
  // Se puede registrar desde una hora antes.
  const esHora = aFechaHora(dosis.programada).getTime() - Date.now() <= UNA_HORA;
  const atrasada = dosis.estado === 'pendiente' && aFechaHora(dosis.programada).getTime() + UNA_HORA < Date.now();

  async function registrar(nuevo: Exclude<EstadoDosis, 'pendiente'>) {
    setGuardando(true);
    try {
      await pacienteService.registrarDosis(medicacionId, dosis.programada, nuevo);
      onCambio();
    } catch (e) {
      setError(parseApiError(e).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={styles.dosis}>
      <View style={styles.dosisFila}>
        <Text style={[styles.dosisHora, atrasada && { color: colors.danger }]}>{hora}</Text>
        {dosis.estado === 'pendiente' && esHora && puedeRegistrar ? (
          <View style={styles.dosisBotones}>
            <BotonDosis texto="Dada" color={colors.success} onPress={() => registrar('administrada')} disabled={guardando} />
            <BotonDosis texto="Rechazó" color={colors.danger} onPress={() => registrar('rechazada')} disabled={guardando} />
            <BotonDosis texto="No se dio" color={colors.accent} onPress={() => registrar('suspendida')} disabled={guardando} />
          </View>
        ) : (
          <Text style={[styles.dosisEstado, { color: estado.color }]}>
            {estado.texto}
            {dosis.hora_real ? ` ${dosis.hora_real.slice(11, 16)}` : ''}
            {dosis.registrada_por ? ` · ${dosis.registrada_por}` : ''}
          </Text>
        )}
      </View>
      {error ? <Text style={styles.dosisError}>{error}</Text> : null}
    </View>
  );
}

function BotonDosis({ texto, color, onPress, disabled }: { texto: string; color: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.botonDosis, { borderColor: color }, disabled && styles.apagado]}>
      <Text style={[styles.botonDosisTexto, { color }]}>{texto}</Text>
    </Pressable>
  );
}

function FormularioMedicacion({
  pacienteId,
  onListo,
  onCancelar,
}: {
  pacienteId: number;
  onListo: () => void;
  onCancelar: () => void;
}) {
  const [nombre, setNombre] = useState('');
  const [dosis, setDosis] = useState('');
  const [via, setVia] = useState('Oral');
  const [cadaHoras, setCadaHoras] = useState(8);
  const [dias, setDias] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function indicar() {
    if (!nombre.trim() || !dosis.trim()) {
      setError('Completá el medicamento y la dosis.');
      return;
    }

    setError(null);
    setGuardando(true);
    try {
      await pacienteService.indicarMedicacion(pacienteId, {
        nombre: nombre.trim(),
        dosis: dosis.trim(),
        via,
        cada_horas: cadaHoras,
        dias: dias ? Number(dias) : null,
      });
      onListo();
    } catch (e) {
      const apiError = parseApiError(e);
      setError(Object.values(apiError.fieldErrors)[0] ?? apiError.message);
      setGuardando(false);
    }
  }

  return (
    <View style={styles.formulario}>
      <ErrorBanner message={error} />
      <TextField label="Medicamento" value={nombre} onChangeText={setNombre} placeholder="Ej: Amoxicilina" />
      <TextField label="Dosis" value={dosis} onChangeText={setDosis} placeholder="Ej: 250 mg" />
      <Opciones label="Vía" opciones={VIAS.map((v) => ({ valor: v, texto: v }))} valor={via} onChange={setVia} />
      <Opciones
        label="Cada"
        opciones={FRECUENCIAS.map((h) => ({ valor: h, texto: `${h} h` }))}
        valor={cadaHoras}
        onChange={setCadaHoras}
      />
      <TextField
        label="Días de tratamiento"
        value={dias}
        onChangeText={setDias}
        keyboardType="number-pad"
        placeholder="Ej: 7"
        hint="Dejalo vacío si no tiene fecha de fin. La primera dosis es ahora."
      />
      <Button title="Indicar" icon="checkmark" onPress={indicar} loading={guardando} />
      <Button title="Cancelar" variant="outline" onPress={onCancelar} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius,
    padding: 16,
    ...borde,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
  },
  itemTexto: {
    flex: 1,
    gap: 2,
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
  proximas: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand,
  },
  suspender: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  anteriores: {
    fontSize: 13,
    color: colors.muted,
  },
  dosis: {
    gap: 2,
    marginTop: 4,
  },
  dosisFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dosisHora: {
    minWidth: 46,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  dosisEstado: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  dosisBotones: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  botonDosis: {
    flexGrow: 1,
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 8,
    paddingVertical: 6,
  },
  botonDosisTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
  apagado: {
    opacity: 0.5,
  },
  dosisError: {
    fontSize: 13,
    color: colors.danger,
  },
  formulario: {
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
  },
});
