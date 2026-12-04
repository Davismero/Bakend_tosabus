import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { TarifaNoEncontrada } from './errores-aplicacion';
import { ScheduleRepository } from '../domain/schedule.repository';
import { Tarifa } from '../domain/tarifa.entity';
import { fechaDesdeTexto } from '../domain/vigencia';

/**
 * RF-07: el pasajero consulta el precio vigente de un tramo en una fecha.
 * El precio mostrado coincide con la tarifa configurada para el tramo; se
 * resuelve por vigencia, nunca por mutación de una tarifa anterior (RF-09).
 * El companyId sale del JWT del servidor (RF-40).
 */
export class ConsultarTarifaPorTramo {
  constructor(private readonly repositorio: ScheduleRepository) {}

  async ejecutar(
    datos: {
      rutaId: string;
      paradaOrigenId: string;
      paradaDestinoId: string;
      fecha: string;
    },
    contexto: ContextoSeguridad,
  ): Promise<Tarifa> {
    const fecha = fechaDesdeTexto(datos.fecha);
    if (!fecha) {
      throw new Error('La fecha debe tener el formato YYYY-MM-DD');
    }
    const tarifa = await this.repositorio.buscarTarifaVigente(
      contexto.companyId,
      datos.rutaId,
      datos.paradaOrigenId,
      datos.paradaDestinoId,
      fecha,
    );
    if (!tarifa) {
      throw new TarifaNoEncontrada();
    }
    return tarifa;
  }
}
