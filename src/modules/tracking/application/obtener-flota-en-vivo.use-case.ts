import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RouteRepository } from '../../routes/domain/route.repository';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { UbicacionRepository } from '../domain/ubicacion.repository';

export interface ElementoFlotaEnVivo {
  viajeId: string;
  rutaId: string;
  nombreRuta: string;
  busId: string;
  conductorId: string;
  fechaHoraSalida: Date;
  fechaHoraLlegada: Date;
  latitud: number | null;
  longitud: number | null;
  velocidadKmh: number | null;
  registradoEn: Date | null;
}

/**
 * Caso de uso para consultar los buses con viaje en curso y su última ubicación (T-27, RF-27).
 * Respeta aislamiento multi-compañía mediante `contexto.companyId` (RF-40).
 */
export class ObtenerFlotaEnVivo {
  constructor(
    private readonly ubicaciones: UbicacionRepository,
    private readonly viajes: ViajeRepository,
    private readonly rutas: RouteRepository,
  ) {}

  async ejecutar(contexto: ContextoSeguridad): Promise<ElementoFlotaEnVivo[]> {
    const [todosLosViajes, rutasActivas] = await Promise.all([
      this.viajes.listar(contexto.companyId, { soloActivos: true }),
      this.rutas.listarActivas(contexto.companyId),
    ]);

    const nombresRuta = new Map(
      rutasActivas.map((ruta) => [ruta.id, ruta.nombreRuta]),
    );
    const viajesEnCurso = todosLosViajes.filter(
      (viaje) => viaje.estadoViaje === 'en_curso',
    );

    return Promise.all(
      viajesEnCurso.map(async (viaje) => {
        const ultima = await this.ubicaciones.obtenerUltimaPorViaje(
          contexto.companyId,
          viaje.id,
        );
        return {
          viajeId: viaje.id,
          rutaId: viaje.idRuta,
          nombreRuta: nombresRuta.get(viaje.idRuta) ?? 'Ruta sin nombre',
          busId: viaje.idBus,
          conductorId: viaje.idConductor,
          fechaHoraSalida: viaje.horaSalida,
          fechaHoraLlegada: viaje.horaLlegada,
          latitud: ultima?.latitud ?? null,
          longitud: ultima?.longitud ?? null,
          velocidadKmh: ultima?.velocidadKmh ?? null,
          registradoEn: ultima?.registradoEn ?? null,
        };
      }),
    );
  }
}
