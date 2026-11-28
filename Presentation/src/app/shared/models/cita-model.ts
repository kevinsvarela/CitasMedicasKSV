export type EstadoCita = 'Programada' | 'Completada' | 'Cancelada';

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
export type CitaCreateInput = Pick<CitaModel, 'medico_id' | 'fecha_hora' | 'motivo'> & { paciente_id?: number };
export type CitaUpdateInput = CitaCreateInput & { id: number };
