import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RouteRepository } from '../../routes/domain/route.repository';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { calcularEstimacionLlegada } from '../domain/estimacion-llegada';
import { UbicacionRepository } from '../domain/ubicacion.repository';
import {
  ParadaTrackingNoEncontrada,
  UbicacionNoDisponible,
  ViajeTrackingNoEncontrado,
} from './errores-aplicacion';

export interface EstimacionLlegada {
  viajeId: string;
  paradaId: string;
  nombreParada: string;
  distanciaKm: number;
  minutosEstimados: number;
  llegadaEstimada: Date;
  actualizadoEn: Date;
}

/**
 * Caso de uso para estimar el tiempo de llegada del bus a una parada (T-26, RF-26).
 * Respeta aislamiento multi-compañía mediante `contexto.companyId` (RF-40).
 */
export class EstimarLlegadaParada {
  constructor(
    private readonly ubicaciones: UbicacionRepository,
    private readonly viajes: ViajeRepository,
    private readonly rutas: RouteRepository,
  ) {}

  async ejecutar(
    viajeId: string,
    paradaId: string,
    contexto: ContextoSeguridad,
  ): Promise<EstimacionLlegada> {
    const viaje = await this.viajes.buscarPorId(contexto.companyId, viajeId);
    if (!viaje) {
      throw new ViajeTrackingNoEncontrado();
    }

    const paradas = await this.rutas.listarParadas(
      contexto.companyId,
      viaje.idRuta,
    );
    const parada = paradas.find((p) => p.id === paradaId);
    if (!parada) {
      throw new ParadaTrackingNoEncontrada();
    }

    const ubicacion = await this.ubicaciones.obtenerUltimaPorViaje(
      contexto.companyId,
      viajeId,
    );
    if (!ubicacion) {
      throw new UbicacionNoDisponible();
    }

    const estimacion = calcularEstimacionLlegada({
      latitudBus: ubicacion.latitud,
      longitudBus: ubicacion.longitud,
      latitudParada: parada.posicion.latitud,
      longitudParada: parada.posicion.longitud,
      velocidadKmh: ubicacion.velocidadKmh,
      ahora: ubicacion.registradoEn,
    });

    return {
      viajeId,
      paradaId: parada.id,
      nombreParada: parada.nombreParada,
      distanciaKm: estimacion.distanciaKm,
      minutosEstimados: estimacion.minutosEstimados,
      llegadaEstimada: estimacion.llegadaEstimada,
      actualizadoEn: ubicacion.registradoEn,
    };
  }
}
