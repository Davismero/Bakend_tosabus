import { AsignacionConductor } from '../domain/asignacion-conductor.entity';
import { Conductor } from '../domain/conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';
import {
  BusConViajeCruzado,
  ConductorConViajeCruzado,
  ViajeYaAsignado,
} from './errores-aplicacion';

/** Doble en memoria de ConductorRepository para pruebas unitarias y HTTP sin BD. */
export class RepositorioConductoresMemoria implements ConductorRepository {
  private readonly conductores = new Map<string, Conductor>();
  private readonly asignaciones = new Map<string, AsignacionConductor>();

  async listar(companyId: string, soloActivos = false): Promise<Conductor[]> {
    return Array.from(this.conductores.values())
      .filter((c) => c.companyId === companyId)
      .filter((c) => !soloActivos || c.estaActivo)
      .sort((a, b) => a.nombreConductor.localeCompare(b.nombreConductor));
  }

  async buscarPorId(companyId: string, id: string): Promise<Conductor | null> {
    const conductor = this.conductores.get(id);
    if (!conductor || conductor.companyId !== companyId) {
      return null;
    }
    return conductor;
  }

  async existeLicencia(
    companyId: string,
    licenciaNormalizada: string,
    excluirId?: string,
  ): Promise<boolean> {
    return Array.from(this.conductores.values()).some(
      (c) =>
        c.companyId === companyId &&
        c.numeroLicencia.toUpperCase() === licenciaNormalizada &&
        c.id !== excluirId,
    );
  }

  async guardar(conductor: Conductor): Promise<Conductor> {
    this.conductores.set(conductor.id, conductor);
    return conductor;
  }

  async actualizar(conductor: Conductor): Promise<Conductor | null> {
    const actual = await this.buscarPorId(conductor.companyId, conductor.id);
    if (!actual) {
      return null;
    }
    this.conductores.set(conductor.id, conductor);
    return conductor;
  }

  async listarAsignaciones(
    companyId: string,
    conductorId: string,
  ): Promise<AsignacionConductor[]> {
    return Array.from(this.asignaciones.values())
      .filter((a) => a.companyId === companyId && a.conductorId === conductorId)
      .sort(
        (a, b) => a.fechaHoraInicio.getTime() - b.fechaHoraInicio.getTime(),
      );
  }

  async buscarAsignacionPorViaje(
    companyId: string,
    viajeId: string,
  ): Promise<AsignacionConductor | null> {
    return (
      Array.from(this.asignaciones.values()).find(
        (a) => a.companyId === companyId && a.viajeId === viajeId,
      ) ?? null
    );
  }

  async existeCruceConductor(
    companyId: string,
    conductorId: string,
    inicio: Date,
    fin: Date,
    excluirViajeId?: string,
  ): Promise<boolean> {
    return Array.from(this.asignaciones.values()).some(
      (a) =>
        a.companyId === companyId &&
        a.conductorId === conductorId &&
        a.viajeId !== excluirViajeId &&
        a.seCruzaCon(inicio, fin),
    );
  }

  async existeCruceBus(
    companyId: string,
    busId: string,
    inicio: Date,
    fin: Date,
    excluirViajeId?: string,
  ): Promise<boolean> {
    return Array.from(this.asignaciones.values()).some(
      (a) =>
        a.companyId === companyId &&
        a.busId === busId &&
        a.viajeId !== excluirViajeId &&
        a.seCruzaCon(inicio, fin),
    );
  }

  async guardarAsignacion(
    asignacion: AsignacionConductor,
  ): Promise<AsignacionConductor> {
    if (await this.buscarAsignacionPorViaje(asignacion.companyId, asignacion.viajeId)) {
      throw new ViajeYaAsignado();
    }
    if (
      await this.existeCruceConductor(
        asignacion.companyId,
        asignacion.conductorId,
        asignacion.fechaHoraInicio,
        asignacion.fechaHoraFin,
      )
    ) {
      throw new ConductorConViajeCruzado();
    }
    if (
      await this.existeCruceBus(
        asignacion.companyId,
        asignacion.busId,
        asignacion.fechaHoraInicio,
        asignacion.fechaHoraFin,
      )
    ) {
      throw new BusConViajeCruzado();
    }
    this.asignaciones.set(asignacion.id, asignacion);
    return asignacion;
  }

  async eliminarAsignacionPorViaje(
    companyId: string,
    conductorId: string,
    viajeId: string,
  ): Promise<boolean> {
    const encontrada = Array.from(this.asignaciones.values()).find(
      (a) =>
        a.companyId === companyId &&
        a.conductorId === conductorId &&
        a.viajeId === viajeId,
    );
    if (!encontrada) {
      return false;
    }
    this.asignaciones.delete(encontrada.id);
    return true;
  }
}
