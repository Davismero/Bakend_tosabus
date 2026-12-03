import { Bus } from './bus.entity';

/**
 * Puerto de salida del módulo fleet para buses (RF-32, RF-40).
 */
export interface BusRepository {
  /** Lista los buses de la compañía ordenados por placa; opcionalmente solo activos. */
  listar(companyId: string, soloActivos?: boolean): Promise<Bus[]>;

  /** Busca un bus por id dentro de la compañía. */
  buscarPorId(companyId: string, id: string): Promise<Bus | null>;

  /** Verifica si existe otra placa igual en la compañía. */
  existePlaca(
    companyId: string,
    placaNormalizada: string,
    excluirId?: string,
  ): Promise<boolean>;

  /** Persiste un bus nuevo. */
  guardar(bus: Bus): Promise<Bus>;

  /** Actualiza los datos o estado de un bus existente. */
  actualizar(bus: Bus): Promise<Bus | null>;
}
