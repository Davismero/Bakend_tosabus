import { randomUUID } from 'crypto';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { Ubicacion } from '../domain/ubicacion.entity';
import { UbicacionRepository } from '../domain/ubicacion.repository';
import {
  ConsentimientoRequerido,
  ViajeNoEnCurso,
  ViajeTrackingNoEncontrado,
} from './errores-aplicacion';
import { UbicacionBroadcaster } from './ubicacion-broadcaster';

/**
 * Caso de uso para registrar la ubicación GPS del conductor (T-23, T-24, RF-24, RF-25, RF-28).
 * Exige consentimiento explícito, que el viaje esté en estado `en_curso` y retransmite por WebSocket.
 */
export class RegistrarUbicacion {
  constructor(
    private readonly ubicaciones: UbicacionRepository,
    private readonly viajes: ViajeRepository,
    private readonly generarId: () => string = () => randomUUID(),
    private readonly broadcaster?: UbicacionBroadcaster,
  ) {}

  async ejecutar(
    datos: {
      viajeId: string;
      conductorId: string;
      latitud: number;
      longitud: number;
      consentimientoOtorgado: boolean;
      velocidadKmh?: number;
    },
    contexto: ContextoSeguridad,
  ): Promise<Ubicacion> {
    if (datos.consentimientoOtorgado !== true) {
      throw new ConsentimientoRequerido();
    }

    const viaje = await this.viajes.buscarPorId(
      contexto.companyId,
      datos.viajeId,
    );
    if (!viaje) {
      throw new ViajeTrackingNoEncontrado();
    }
    if (viaje.estadoViaje !== 'en_curso') {
      throw new ViajeNoEnCurso();
    }

    const ubicacion = Ubicacion.crear({
      id: this.generarId(),
      companyId: contexto.companyId,
      viajeId: datos.viajeId,
      conductorId: datos.conductorId,
      latitud: datos.latitud,
      longitud: datos.longitud,
      consentimientoOtorgado: true,
      velocidadKmh: datos.velocidadKmh,
    });

    const guardada = await this.ubicaciones.registrar(ubicacion);
    this.broadcaster?.emitirUbicacion(guardada);
    return guardada;
  }
}
