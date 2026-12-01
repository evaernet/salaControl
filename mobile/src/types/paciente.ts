import type { Cama, Sala } from './sala';

export type Aislamiento = 'ninguno' | 'contacto' | 'gotitas' | 'aereo';
export type Gravedad = 'estable' | 'vigilar' | 'inestable';
export type TipoDocumento = 'DNI' | 'Pasaporte' | 'Otro';

// Una internación. fecha_alta vacía = sigue internado.
export interface Paciente {
  id: number;
  cama_id: number | null;
  nombre: string;
  apellido: string;
  tipo_documento: TipoDocumento | null;
  numero_documento: string | null;
  fecha_nacimiento: string; // "2022-03-10"
  peso: number | null;
  diagnostico: string;
  diagnosticos_base: string | null;
  aislamiento: Aislamiento;
  // Para el pase de guardia.
  gravedad: Gravedad;
  contingencia: string | null;
  alergias: string | null;
  obra_social: string | null;
  acompanante_parentesco: string | null;
  acompanante: string | null;
  acompanante_telefono: string | null;
  fecha_ingreso: string; // "2026-10-26 15:30"
  fecha_alta: string | null;
  // Avisos calculados por el servidor (fiebre, control atrasado, fin de medicación).
  alertas: string[];
  ultimo_control?: Control | null;
  controles?: Control[];
  medicaciones?: Medicacion[];
  cama?: (Cama & { sala?: Sala }) | null;
  evoluciones?: Evolucion[];
  ultima_evolucion?: Evolucion | null;
  pendientes?: Pendiente[];
  // Otras internaciones de la misma persona (por documento).
  internaciones_anteriores?: Paciente[];
}

export interface Evolucion {
  id: number;
  texto: string;
  fecha: string; // "2026-10-26 15:30"
  user?: { nombre: string; apellido: string } | null;
}

export interface Pendiente {
  id: number;
  texto: string;
  hecho: boolean;
}

export type EstadoDosis = 'pendiente' | 'administrada' | 'rechazada' | 'suspendida';

// Un horario de la medicación (de 12 h antes a 12 h después de ahora).
export interface Dosis {
  programada: string; // "2026-10-26 08:00"
  estado: EstadoDosis;
  hora_real: string | null;
  registrada_por: string | null;
}

export interface Control {
  id: number;
  temperatura: number;
  observacion: string | null;
  fecha: string; // "2026-10-26 15:30"
  user?: { nombre: string; apellido: string } | null;
}

export interface Medicacion {
  id: number;
  nombre: string;
  dosis: string;
  via: string;
  cada_horas: number;
  dias: number | null;
  inicio: string; // "2026-10-26 15:30"
  suspendida: string | null;
  agenda?: Dosis[];
}
