import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RouteRepository } from '../../routes/domain/route.repository';
import { ErrorDominioTarifa } from '../domain/errores-dominio';
import { ScheduleRepository } from '../domain/schedule.repository';
import { Tarifa } from '../domain/tarifa.entity';
import { fechaObligatoria } from '../domain/vigencia';
import {
  RutaDeHorariosNoEncontrada,
  TarifaNoEncontrada,
} from './errores-aplicacion';

/**
 * RF-09: edita precio, moneda y vigencia de una tarifa. El tramo es inmutable.
 * El companyId sale del JWT (RF-40).
 */
export class EditarTarifa {
  constructor(
    private readonly repositorio: ScheduleRepository,
    private readonly rutas: RouteRepository,
  ) {}

  async ejecutar(
    id: string,
    datos: {
      precio: number;
      moneda?: string;
      vigenteDesde?: string | null;
      vigenteHasta?: string | null;
    },
    contexto: ContextoSeguridad,
  ): Promise<Tarifa> {
    const tarifa = await this.repositorio.buscarTarifaPorId(
      contexto.companyId,
      id,
    );
    if (!tarifa) {
      throw new TarifaNoEncontrada('Tarifa no encontrada');
    }
    const ruta = await this.rutas.buscarPorId(
      contexto.companyId,
      tarifa.rutaId,
    );
    if (!ruta) {
      throw new RutaDeHorariosNoEncontrada();
    }
    tarifa.editar({
      precio: datos.precio,
      moneda: datos.moneda ?? tarifa.divisa,
      vigenteDesde: datos.vigenteDesde
        ? fechaObligatoria(
            datos.vigenteDesde,
            'La fecha de inicio de vigencia debe tener el formato YYYY-MM-DD',
            ErrorDominioTarifa,
          )
        : null,
      vigenteHasta: datos.vigenteHasta
        ? fechaObligatoria(
            datos.vigenteHasta,
            'La fecha de fin de vigencia debe tener el formato YYYY-MM-DD',
            ErrorDominioTarifa,
          )
        : null,
      idsParadasEnOrden: ruta.paradasOrdenadas.map((parada) => parada.id),
    });
    const actualizada = await this.repositorio.actualizarTarifa(tarifa);
    if (!actualizada) {
      throw new TarifaNoEncontrada('Tarifa no encontrada');
    }
    return actualizada;
  }
}
