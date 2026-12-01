import { Bus } from './bus.entity';

/**
 * Puerto de salida del módulo fleet para buses (arquitectura hexagonal, §8).
 * Todas las operaciones llevan el companyId del JWT del servidor (RF-40).
 */
export interface BusRepository {
  /** Lista los buses de la compañía ordenados por placa; opcionalmente solo activos. */
  listar(companyId: string, soloActivos?: boolean): Promise<Bus[]>;

  /** Busca un bus por id dentro de la compañía. */
  buscarPorId(companyId: string, id: string): Promise<Bus | null>;

  /** Verifica si ya existe otro bus con la misma placa normalizada en la compañía. */
  existePlaca(
    companyId: string,
    placaNormalizada: string,
    excluirId?: string,
  ): Promise<boolean>;

  /** Persiste un bus nuevo. */
  guardar(bus: Bus): Promise<Bus>;

  /** Actualiza placa, capacidad y estado de un bus existente. */
  actualizar(bus: Bus): Promise<Bus | null>;
}
