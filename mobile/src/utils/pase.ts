import type { Pase } from '@/services/pacienteService';
import type { Paciente } from '@/types/paciente';

import { aFechaHora, diaDeInternacion, edad, fechaLegible, horaConDia } from './fechas';
import { grados } from './numeros';

// Por cada medicación: las dosis atrasadas sin registrar y la próxima.
export function dosisPendientes(paciente: Paciente): string[] {
  return (paciente.medicaciones ?? []).flatMap((m) => {
    const pendientes = (m.agenda ?? []).filter((d) => d.estado === 'pendiente');
    const atrasadas = pendientes.filter((d) => aFechaHora(d.programada).getTime() <= Date.now());
    const proxima = pendientes.find((d) => aFechaHora(d.programada).getTime() > Date.now());
    return [
      ...atrasadas.map((d) => `${m.nombre} ${horaConDia(d.programada)} (atrasada)`),
      ...(proxima ? [`${m.nombre} ${horaConDia(proxima.programada)}`] : []),
    ];
  });
}

// El pase en texto, para mandarlo por WhatsApp o correo.
export function paseEnTexto(pase: Pase): string {
  const lineas = [`PASE DE GUARDIA · ${pase.sala.nombre} · ${fechaLegible(pase.generado)}`, ''];

  for (const p of pase.pacientes) {
    lineas.push(`CAMA ${p.cama?.numero} · ${p.apellido}, ${p.nombre} (${edad(p.fecha_nacimiento)}) · ${p.gravedad.toUpperCase()}`);
    lineas.push(`Dx: ${p.diagnostico} · Día ${diaDeInternacion(p.fecha_ingreso)} de internación`);
    if (p.alergias) lineas.push(`Alergias: ${p.alergias}`);
    if (p.ultimo_control) lineas.push(`Última T°: ${grados(p.ultimo_control.temperatura)} (${p.ultimo_control.fecha.slice(11, 16)})`);
    const pendientes = dosisPendientes(p);
    if (pendientes.length > 0) lineas.push(`Medicación pendiente: ${pendientes.join(', ')}`);
    if (p.alertas.length > 0) lineas.push(`Alertas: ${p.alertas.join('; ')}`);
    if (p.contingencia) lineas.push(`Si empeora: ${p.contingencia}`);
    const tareas = (p.pendientes ?? []).filter((t) => !t.hecho);
    if (tareas.length > 0) lineas.push(`Pendientes: ${tareas.map((t) => t.texto).join('; ')}`);
    lineas.push('');
  }

  return lineas.join('\n');
}
