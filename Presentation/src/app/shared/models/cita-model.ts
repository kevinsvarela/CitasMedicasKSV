export type EstadoCita = 'Programada' | 'Completada' | 'Cancelada';

export const ETIQUETAS_ESTADO: Record<EstadoCita, string> = {
  Programada: 'Programada',
  Completada: 'Atendida',
  Cancelada: 'Cancelada',
};

export interface CitaModel {
  id?: number;
  paciente_id: number;
  paciente?: string;
  medico_id: number;
  medico?: string;
  especialidad?: string;
  fecha_hora: string;
  estado?: EstadoCita;
  motivo?: string | null;
}
export type CitaCreateInput = Pick<CitaModel, 'paciente_id' | 'medico_id' | 'fecha_hora' | 'motivo'>;
export type CitaUpdateInput = CitaCreateInput & { id: number };
