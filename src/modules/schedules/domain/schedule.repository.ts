import { Horario } from './horario.entity';
import { Tarifa } from './tarifa.entity';

/**
 * Puerto de salida del módulo schedules (arquitectura hexagonal, §8).
 * Todas las operaciones reciben el companyId del JWT del servidor (RF-40).
 * La infraestructura además aplica RLS en PostgreSQL como refuerzo.
 */
export interface ScheduleRepository {
  /** Horarios activos y vigentes de una ruta, ordenados por hora (RF-05/RF-08). */
  listarHorarios(
    companyId: string,
    rutaId: string,
    fecha: Date,
  ): Promise<Horario[]>;

  /** Busca un horario por id dentro de la compañía. */
  buscarHorarioPorId(companyId: string, id: string): Promise<Horario | null>;

  /** Da de alta un horario. */
  guardarHorario(horario: Horario): Promise<Horario>;

  /** Edita un horario existente; null si no pertenece a la compañía. */
  actualizarHorario(horario: Horario): Promise<Horario | null>;

  /** Desactiva un horario (RF-08). */
  desactivarHorario(companyId: string, id: string): Promise<Horario | null>;

  /** Lista todas las tarifas de una ruta (RF-09), ordenadas por vigencia. */
  listarTarifas(companyId: string, rutaId: string): Promise<Tarifa[]>;

  /**
   * Tarifa vigente en `fecha` para el tramo indicado (RF-07).
   * Devuelve null si no hay ninguna configurada.
   */
  buscarTarifaVigente(
    companyId: string,
    rutaId: string,
    paradaOrigenId: string,
    paradaDestinoId: string,
    fecha: Date,
  ): Promise<Tarifa | null>;

  /** Busca una tarifa por id dentro de la compañía. */
  buscarTarifaPorId(companyId: string, id: string): Promise<Tarifa | null>;

  /** Da de alta una tarifa. */
  guardarTarifa(tarifa: Tarifa): Promise<Tarifa>;

  /** Edita una tarifa existente; null si no pertenece a la compañía. */
  actualizarTarifa(tarifa: Tarifa): Promise<Tarifa | null>;

  /** Desactiva una tarifa (RF-09). */
  desactivarTarifa(companyId: string, id: string): Promise<Tarifa | null>;
}
