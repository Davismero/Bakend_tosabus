import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ScheduleRepository } from '../domain/schedule.repository';
import { Tarifa } from '../domain/tarifa.entity';

/** RF-09: lista las tarifas de una ruta de la compañía del token (RF-40). */
export class ListarTarifasPorRuta {
  constructor(private readonly repositorio: ScheduleRepository) {}

  async ejecutar(rutaId: string, contexto: ContextoSeguridad): Promise<Tarifa[]> {
    return this.repositorio.listarTarifas(contexto.companyId, rutaId);
  }
}
