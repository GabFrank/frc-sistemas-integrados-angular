import { Funcionario } from '../../personas/funcionarios/funcionario.model';

export type TipoSolicitudFuncionario =
  'UNIFORME' | 'CONSTANCIA_TRABAJO' | 'PERMISO' | 'CAMBIO_HORARIO' | 'RECLAMO_MARCACION' | 'OTRO';
export type EstadoSolicitudFuncionario = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

/** Lo que el funcionario pide desde la app y no es vale ni vacación. Aprobarlo no cambia nada más. */
export class SolicitudFuncionario {
  id: number;
  funcionario: Funcionario;
  tipo: TipoSolicitudFuncionario;
  detalle: string;
  /** yyyy-MM-dd */
  fechaDesde: string;
  fechaHasta: string;
  estado: EstadoSolicitudFuncionario;
  respuesta: string;
  /** Nickname de quien respondió. */
  resueltoPorNombre: string;
  resueltoEn: Date;
  creadoEn: Date;
}

export const ESTADOS_SOLICITUD: Record<EstadoSolicitudFuncionario, string> = {
  PENDIENTE: 'Pendiente',
  APROBADA: 'Aprobado',
  RECHAZADA: 'Rechazado',
};

/** Cómo se llama cada pedido y qué tiene que hacer RRHH aparte, si hace falta. */
export const TIPOS_SOLICITUD: { valor: TipoSolicitudFuncionario; nombre: string; aparte?: string }[] = [
  { valor: 'UNIFORME', nombre: 'Uniforme' },
  { valor: 'CONSTANCIA_TRABAJO', nombre: 'Constancia de trabajo' },
  { valor: 'PERMISO', nombre: 'Permiso', aparte: 'Aprobar no justifica la ausencia: cargala en RRHH > Asistencia > Justificativos.' },
  { valor: 'CAMBIO_HORARIO', nombre: 'Cambio de horario', aparte: 'Aprobar no cambia el horario: cambialo en RRHH > Personal > Funcionarios.' },
  { valor: 'RECLAMO_MARCACION', nombre: 'Reclamo de marcación', aparte: 'Aprobar no corrige la marcación: revisala en RRHH > Asistencia > Historial de marcaciones.' },
  { valor: 'OTRO', nombre: 'Otro' },
];
