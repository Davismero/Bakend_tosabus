import { AsignacionConductor } from './asignacion-conductor.entity';
import { Conductor } from './conductor.entity';

/**
 * Puerto de salida del módulo fleet para conductores y asignaciones (RF-33, RF-40).
 */
export interface ConductorRepository {
  /** Lista los conductores de la compañía ordenados por nombre; opcionalmente solo activos. */
  listar(companyId: string, soloActivos?: boolean): Promise<Conductor[]>;

  /** Busca un conductor por id dentro de la compañía. */
  buscarPorId(companyId: string, id: string): Promise<Conductor | null>;

  /** Verifica si existe otra licencia igual en la compañía. */
  existeLicencia(
    companyId: string,
    licenciaNormalizada: string,
    excluirId?: string,
  ): Promise<boolean>;

  /** Persiste un conductor nuevo. */
  guardar(conductor: Conductor): Promise<Conductor>;

  /** Actualiza los datos o estado de un conductor existente. */
  actualizar(conductor: Conductor): Promise<Conductor | null>;

  /** Lista las asignaciones de un conductor ordenadas por inicio. */
  listarAsignaciones(
    companyId: string,
    conductorId: string,
  ): Promise<AsignacionConductor[]>;

  /** Busca la asignación asociada a un viaje dentro de la compañía. */
  buscarAsignacionPorViaje(
    companyId: string,
    viajeId: string,
  ): Promise<AsignacionConductor | null>;

  /** Indica si el conductor ya tiene otro viaje que se cruce en el rango [inicio, fin). */
  existeCruceConductor(
    companyId: string,
    conductorId: string,
    inicio: Date,
    fin: Date,
    excluirViajeId?: string,
  ): Promise<boolean>;

  /** Indica si el bus ya tiene otro viaje que se cruce en el rango [inicio, fin). */
  existeCruceBus(
    companyId: string,
    busId: string,
    inicio: Date,
    fin: Date,
    excluirViajeId?: string,
  ): Promise<boolean>;

  /** Guarda una asignación verificando atómicamente ausencia de cruces. */
  guardarAsignacion(asignacion: AsignacionConductor): Promise<AsignacionConductor>;

  /** Elimina la asignación de un viaje para ese conductor. */
  eliminarAsignacionPorViaje(
    companyId: string,
    conductorId: string,
    viajeId: string,
  ): Promise<boolean>;
}
