import { api } from '@/api/client';
import type { Sala } from '@/types/sala';
import type {
  Aislamiento,
  Control,
  EstadoDosis,
  Evolucion,
  Gravedad,
  Medicacion,
  Paciente,
  Pendiente,
  TipoDocumento,
} from '@/types/paciente';

// Lo que se manda al internar o editar (al internar se agrega la cama).
export interface DatosPaciente {
  nombre: string;
  apellido: string;
  tipo_documento: TipoDocumento;
  numero_documento: string;
  fecha_nacimiento: string;
  peso: number | null;
  diagnostico: string;
  diagnosticos_base: string;
  aislamiento: Aislamiento;
  alergias: string;
  obra_social: string;
  acompanante_parentesco: string | null;
  acompanante: string;
  acompanante_telefono: string;
}

export interface DatosMedicacion {
  nombre: string;
  dosis: string;
  via: string;
  cada_horas: number;
  dias: number | null;
}

// Lo que devuelve el pase de guardia de una sala.
export interface Pase {
  sala: Sala;
  generado: string;
  pacientes: Paciente[];
}

export const pacienteService = {
  async get(id: number): Promise<Paciente> {
    const { data } = await api.get<Paciente>(`/pacientes/${id}`);
    return data;
  },

  async internar(camaId: number, datos: DatosPaciente): Promise<Paciente> {
    const { data } = await api.post<Paciente>('/pacientes', { ...datos, cama_id: camaId });
    return data;
  },

  async editar(id: number, datos: DatosPaciente): Promise<Paciente> {
    const { data } = await api.put<Paciente>(`/pacientes/${id}`, datos);
    return data;
  },

  async cambiarCama(id: number, camaId: number): Promise<Paciente> {
    const { data } = await api.post<Paciente>(`/pacientes/${id}/cambiar-cama`, { cama_id: camaId });
    return data;
  },

  async alta(id: number): Promise<Paciente> {
    const { data } = await api.post<Paciente>(`/pacientes/${id}/alta`);
    return data;
  },

  async registrarTemperatura(id: number, temperatura: number, observacion: string): Promise<Control> {
    const { data } = await api.post<Control>(`/pacientes/${id}/controles`, { temperatura, observacion });
    return data;
  },

  async indicarMedicacion(id: number, datos: DatosMedicacion): Promise<Medicacion> {
    const { data } = await api.post<Medicacion>(`/pacientes/${id}/medicaciones`, datos);
    return data;
  },

  async suspenderMedicacion(medicacionId: number): Promise<Medicacion> {
    const { data } = await api.post<Medicacion>(`/medicaciones/${medicacionId}/suspender`);
    return data;
  },

  // Pacientes internados o dados de alta, por nombre, apellido o documento.
  async buscar(texto: string): Promise<Paciente[]> {
    const { data } = await api.get<Paciente[]>('/pacientes', { params: { buscar: texto } });
    return data;
  },

  // La última internación con ese documento, para no volver a cargar todo.
  async anterior(tipo: TipoDocumento, numero: string): Promise<Paciente> {
    const { data } = await api.get<Paciente>('/pacientes/anterior', { params: { tipo, numero } });
    return data;
  },

  // programada: "2026-10-26 08:00", como viene en la agenda.
  async registrarDosis(medicacionId: number, programada: string, estado: Exclude<EstadoDosis, 'pendiente'>) {
    await api.post(`/medicaciones/${medicacionId}/dosis`, { programada, estado });
  },

  async escribirEvolucion(id: number, texto: string): Promise<Evolucion> {
    const { data } = await api.post<Evolucion>(`/pacientes/${id}/evoluciones`, { texto });
    return data;
  },

  async pase(salaId: number): Promise<Pase> {
    const { data } = await api.get<Pase>(`/salas/${salaId}/pase`);
    return data;
  },

  async actualizarPase(id: number, gravedad: Gravedad, contingencia: string) {
    await api.put(`/pacientes/${id}/pase`, { gravedad, contingencia });
  },

  async agregarPendiente(id: number, texto: string): Promise<Pendiente> {
    const { data } = await api.post<Pendiente>(`/pacientes/${id}/pendientes`, { texto });
    return data;
  },

  async marcarPendiente(pendienteId: number, hecho: boolean) {
    await api.put(`/pendientes/${pendienteId}`, { hecho });
  },

  async borrarPendiente(pendienteId: number) {
    await api.delete(`/pendientes/${pendienteId}`);
  },
};
