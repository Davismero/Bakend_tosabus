import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RouteRepository } from '../../routes/domain/route.repository';
import { RutaDeHorariosNoEncontrada } from './errores-aplicacion';
import { ErrorDominioTarifa } from '../domain/errores-dominio';
import { ScheduleRepository } from '../domain/schedule.repository';
import { Tarifa } from '../domain/tarifa.entity';
import { fechaObligatoria } from '../domain/vigencia';

/** RF-09: da de alta una tarifa vigente para un tramo de una ruta. */
export class CrearTarifa {
  constructor(
    private readonly repositorio: ScheduleRepository,
    private readonly rutas: RouteRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(
    datos: {
      rutaId: string;
      paradaOrigenId: string;
      paradaDestinoId: string;
      precio: number;
      moneda?: string;
      vigenteDesde?: string | null;
      vigenteHasta?: string | null;
    },
    contexto: ContextoSeguridad,
  ): Promise<Tarifa> {
    const idsParadasEnOrden = await this.ordenParadas(datos.rutaId, contexto);
    return this.repositorio.guardarTarifa(
      Tarifa.crear({
        id: this.generadorId(),
        companyId: contexto.companyId,
        rutaId: datos.rutaId,
        paradaOrigenId: datos.paradaOrigenId,
        paradaDestinoId: datos.paradaDestinoId,
        precio: datos.precio,
        moneda: datos.moneda,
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
        idsParadasEnOrden,
      }),
    );
  }

  /** Usa el puerto público del módulo routes, sin tocar sus tablas (§8). */
  private async ordenParadas(
    rutaId: string,
    contexto: ContextoSeguridad,
  ): Promise<string[]> {
    const ruta = await this.rutas.buscarPorId(contexto.companyId, rutaId);
    if (!ruta) {
      throw new RutaDeHorariosNoEncontrada();
    }
    return ruta.paradasOrdenadas.map((parada) => parada.id);
  }
}
