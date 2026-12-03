import { Bus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';

/** Doble en memoria de BusRepository para pruebas unitarias y HTTP sin BD. */
export class RepositorioBusesMemoria implements BusRepository {
  private readonly buses = new Map<string, Bus>();

  async listar(companyId: string, soloActivos = false): Promise<Bus[]> {
    return Array.from(this.buses.values())
      .filter((b) => b.companyId === companyId)
      .filter((b) => !soloActivos || b.estaActivo)
      .sort((a, b) => a.numeroPlaca.localeCompare(b.numeroPlaca));
  }

  async buscarPorId(companyId: string, id: string): Promise<Bus | null> {
    const bus = this.buses.get(id);
    if (!bus || bus.companyId !== companyId) {
      return null;
    }
    return bus;
  }

  async existePlaca(
    companyId: string,
    placaNormalizada: string,
    excluirId?: string,
  ): Promise<boolean> {
    return Array.from(this.buses.values()).some(
      (b) =>
        b.companyId === companyId &&
        b.numeroPlaca.toUpperCase() === placaNormalizada &&
        b.id !== excluirId,
    );
  }

  async guardar(bus: Bus): Promise<Bus> {
    this.buses.set(bus.id, bus);
    return bus;
  }

  async actualizar(bus: Bus): Promise<Bus | null> {
    const actual = await this.buscarPorId(bus.companyId, bus.id);
    if (!actual) {
      return null;
    }
    this.buses.set(bus.id, bus);
    return bus;
  }
}
