import { Horario } from '../domain/horario.entity';
import { ScheduleRepository } from '../domain/schedule.repository';
import { Tarifa } from '../domain/tarifa.entity';

/**
 * Doble de `ScheduleRepository` para pruebas sin base de datos.
 * Refuerza RF-40: ninguna operación devuelve o modifica filas de otra compañía,
 * igual que haría RLS en PostgreSQL.
 */
export class RepositorioHorariosMemoria implements ScheduleRepository {
  private readonly horarios = new Map<string, Horario>();
  private readonly tarifas = new Map<string, Tarifa>();

  private clave(companyId: string, id: string): string {
    return `${companyId}:${id}`;
  }

  async listarHorarios(
    companyId: string,
    rutaId: string,
    fecha: Date,
  ): Promise<Horario[]> {
    return [...this.horarios.values()]
      .filter(
        (h) =>
          h.companyId === companyId &&
          h.rutaId === rutaId &&
          h.aplicaEn(fecha),
      )
      .sort((a, b) => a.hora.localeCompare(b.hora));
  }

  async buscarHorarioPorId(
    companyId: string,
    id: string,
  ): Promise<Horario | null> {
    const horario = this.horarios.get(this.clave(companyId, id));
    return horario?.companyId === companyId ? horario : null;
  }

  async guardarHorario(horario: Horario): Promise<Horario> {
    this.horarios.set(this.clave(horario.companyId, horario.id), horario);
    return horario;
  }

  async actualizarHorario(horario: Horario): Promise<Horario | null> {
    const clave = this.clave(horario.companyId, horario.id);
    if (!this.horarios.has(clave)) {
      return null;
    }
    this.horarios.set(clave, horario);
    return horario;
  }

  async desactivarHorario(
    companyId: string,
    id: string,
  ): Promise<Horario | null> {
    const horario = await this.buscarHorarioPorId(companyId, id);
    if (!horario) {
      return null;
    }
    horario.desactivar();
    return horario;
  }

  async listarTarifas(companyId: string, rutaId: string): Promise<Tarifa[]> {
    return [...this.tarifas.values()]
      .filter((t) => t.companyId === companyId && t.rutaId === rutaId)
      .sort((a, b) => {
        const inicioA = a.inicioVigencia?.getTime() ?? 0;
        const inicioB = b.inicioVigencia?.getTime() ?? 0;
        return inicioA - inicioB || a.paradaOrigenId.localeCompare(b.paradaOrigenId);
      });
  }

  async buscarTarifaVigente(
    companyId: string,
    rutaId: string,
    paradaOrigenId: string,
    paradaDestinoId: string,
    fecha: Date,
  ): Promise<Tarifa | null> {
    const candidatas = [...this.tarifas.values()]
      .filter(
        (t) =>
          t.companyId === companyId &&
          t.rutaId === rutaId &&
          t.paradaOrigenId === paradaOrigenId &&
          t.paradaDestinoId === paradaDestinoId &&
          t.aplicaEn(fecha),
      )
      .sort((a, b) => {
        const inicioA = a.inicioVigencia?.getTime() ?? 0;
        const inicioB = b.inicioVigencia?.getTime() ?? 0;
        return inicioB - inicioA;
      });
    return candidatas[0] ?? null;
  }

  async buscarTarifaPorId(
    companyId: string,
    id: string,
  ): Promise<Tarifa | null> {
    const tarifa = this.tarifas.get(this.clave(companyId, id));
    return tarifa?.companyId === companyId ? tarifa : null;
  }

  async guardarTarifa(tarifa: Tarifa): Promise<Tarifa> {
    this.tarifas.set(this.clave(tarifa.companyId, tarifa.id), tarifa);
    return tarifa;
  }

  async actualizarTarifa(tarifa: Tarifa): Promise<Tarifa | null> {
    const clave = this.clave(tarifa.companyId, tarifa.id);
    if (!this.tarifas.has(clave)) {
      return null;
    }
    this.tarifas.set(clave, tarifa);
    return tarifa;
  }

  async desactivarTarifa(
    companyId: string,
    id: string,
  ): Promise<Tarifa | null> {
    const tarifa = await this.buscarTarifaPorId(companyId, id);
    if (!tarifa) {
      return null;
    }
    tarifa.desactivar();
    return tarifa;
  }
}
