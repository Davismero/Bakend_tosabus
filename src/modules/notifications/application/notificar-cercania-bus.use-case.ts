import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RouteRepository } from '../../routes/domain/route.repository';
import { calcularDistanciaKm } from '../../tracking/domain/estimacion-llegada';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { EnviarNotificacion } from './enviar-notificacion.use-case';

export interface EntradaCercaniaBus {
  viajeId: string;
  latitudBus: number;
  longitudBus: number;
  radioKm?: number;
}

export interface ResultadoCercaniaBus {
  viajeId: string;
  paradaCercana?: string;
  distanciaKm?: number;
  pasajerosNotificados: number;
}

/**
 * Envía aviso de cercanía cuando el bus entra en el radio de una parada de la ruta (T-36, RF-31, RF-40).
 */
export class NotificarCercaniaBus {
  constructor(
    private readonly viajes: ViajeRepository,
    private readonly rutas: RouteRepository,
    private readonly boletos: BoletoRepository,
    private readonly enviarNotificacion: EnviarNotificacion,
  ) {}

  async ejecutar(
    entrada: EntradaCercaniaBus,
    contexto: ContextoSeguridad,
  ): Promise<ResultadoCercaniaBus> {
    const viaje = await this.viajes.buscarPorId(
      contexto.companyId,
      entrada.viajeId,
    );
    if (!viaje) {
      throw new Error('El viaje solicitado no existe en esta compañía');
    }

    const radioKm = entrada.radioKm ?? 1;
    const paradas = await this.rutas.listarParadas(
      contexto.companyId,
      viaje.idRuta,
    );

    let mejorParada: { nombre: string; distanciaKm: number } | undefined;
    for (const parada of paradas) {
      const distancia = calcularDistanciaKm(
        entrada.latitudBus,
        entrada.longitudBus,
        parada.posicion.latitud,
        parada.posicion.longitud,
      );
      if (
        distancia <= radioKm &&
        (!mejorParada || distancia < mejorParada.distanciaKm)
      ) {
        mejorParada = {
          nombre: parada.nombreParada,
          distanciaKm: Math.round(distancia * 100) / 100,
        };
      }
    }

    if (!mejorParada) {
      return {
        viajeId: viaje.id,
        pasajerosNotificados: 0,
      };
    }

    const boletos = await this.boletos.listar(contexto.companyId, {
      viajeId: viaje.id,
    });
    const pasajerosUnicos = Array.from(
      new Set(
        boletos
          .filter(
            (b) => b.getEstado === 'emitido' || b.getEstado === 'pagado',
          )
          .map((b) => b.pasajeroId),
      ),
    );

    await Promise.all(
      pasajerosUnicos.map((pasajeroId) =>
        this.enviarNotificacion.ejecutar(
          {
            usuarioId: pasajeroId,
            tipo: 'bus_cercano',
            titulo: 'Tu bus está cerca',
            cuerpo: `El bus se encuentra a ${mejorParada.distanciaKm} km de la parada ${mejorParada.nombre}.`,
            referenciaId: viaje.id,
          },
          contexto,
        ),
      ),
    );

    return {
      viajeId: viaje.id,
      paradaCercana: mejorParada.nombre,
      distanciaKm: mejorParada.distanciaKm,
      pasajerosNotificados: pasajerosUnicos.length,
    };
  }
}
