import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ScheduleRepository } from '../domain/schedule.repository';
import { Tarifa } from '../domain/tarifa.entity';
import { TarifaNoEncontrada } from './errores-aplicacion';

/** RF-09: desactiva una tarifa; deja de ofrecerse a nuevas reservas. */
export class DesactivarTarifa {
  constructor(private readonly repositorio: ScheduleRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Tarifa> {
    const tarifa = await this.repositorio.desactivarTarifa(
      contexto.companyId,
      id,
    );
    if (!tarifa) {
      throw new TarifaNoEncontrada('Tarifa no encontrada');
    }
    return tarifa;
  }
}
