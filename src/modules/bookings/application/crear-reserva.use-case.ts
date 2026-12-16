import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { EnviarNotificacion } from '../../notifications/application/enviar-notificacion.use-case';
import {
  Boleto,
  calcularMontoConCategoria,
  CategoriaTarifa,
  TipoUbicacionBoleto,
} from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import { AsientoOcupado } from './errores-aplicacion';
import { ExpirarReservas } from './expirar-reservas.use-case';

/** T-16 (RF-12): minutos que una reserva `reservado` espera pago. Por defecto 15. */
export const TTL_RESERVA_MINUTOS_DEFECTO = 15;

export interface CapacidadViaje {
  asientos: number;
  dePie: number;
}

export interface PrecioTramoResuelto {
  tarifaId?: string;
  precioBase: number;
}

/** Lee `RESERVA_EXPIRACION_MINUTOS`; entero >0, con fallback seguro. */
export function ttlReservaMinutos(
  valor: string | undefined = process.env.RESERVA_EXPIRACION_MINUTOS,
): number {
  const n = Number(valor);
  return Number.isFinite(n) && Number.isInteger(n) && n > 0
    ? n
    : TTL_RESERVA_MINUTOS_DEFECTO;
}

/** RF-11 (T-15) + T-16/RF-12: reserva un asiento (manual o automático) o cupo de pie con bloqueo y expiración. */
export class CrearReserva {
  constructor(
    private readonly repositorio: BoletoRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
    private readonly expirarReservas?: ExpirarReservas,
    private readonly minutosExpiracion: number = ttlReservaMinutos(),
    private readonly ahora: () => Date = () => new Date(),
    private readonly enviarNotificacion?: EnviarNotificacion,
    private readonly obtenerCapacidadViaje?: (
      companyId: string,
      viajeId: string,
    ) => Promise<CapacidadViaje>,
    private readonly obtenerPrecioTramo?: (
      companyId: string,
      viajeId: string,
      paradaOrigenId?: string,
      paradaDestinoId?: string,
    ) => Promise<PrecioTramoResuelto | null>,
  ) {}

  async ejecutar(
    datos: {
      viajeId: string;
      pasajeroId: string;
      numeroAsiento?: number;
      tipoUbicacion?: TipoUbicacionBoleto;
      asignacionAutomatica?: boolean;
      paradaOrigenId?: string;
      paradaDestinoId?: string;
      categoriaTarifa?: CategoriaTarifa;
    },
    contexto: ContextoSeguridad,
  ): Promise<Boleto> {
    const momento = this.ahora();

    // T-16: libera asientos de reservas `reservado` ya vencidas antes de reservar.
    await this.expirarReservas?.ejecutar(contexto.companyId, momento);

    const expiraEn = new Date(momento.getTime() + this.minutosExpiracion * 60_000);
    const tipoUbicacion: TipoUbicacionBoleto = datos.tipoUbicacion ?? 'asiento';
    const categoriaTarifa: CategoriaTarifa = datos.categoriaTarifa ?? 'general';

    const tramoResuelto = await this.obtenerPrecioTramo?.(
      contexto.companyId,
      datos.viajeId,
      datos.paradaOrigenId,
      datos.paradaDestinoId,
    );
    const calculoPrecio = tramoResuelto
      ? calcularMontoConCategoria(tramoResuelto.precioBase, categoriaTarifa)
      : undefined;

    const metadatosTarifa = {
      paradaOrigenId: datos.paradaOrigenId,
      paradaDestinoId: datos.paradaDestinoId,
      tarifaId: tramoResuelto?.tarifaId,
      precioPagado: calculoPrecio?.precioFinal,
      categoriaTarifa,
      porcentajeDescuento:
        calculoPrecio?.porcentajeDescuento ??
        (categoriaTarifa === 'medio_pasaje' ? 50 : 0),
    };

    let guardado: Boleto;
    if (tipoUbicacion === 'de_pie') {
      guardado = await this.reservarDePie(
        { ...datos, ...metadatosTarifa },
        contexto,
        expiraEn,
        momento,
      );
    } else if (
      datos.asignacionAutomatica === true ||
      datos.numeroAsiento === undefined
    ) {
      guardado = await this.reservarAsientoAutomatico(
        { ...datos, ...metadatosTarifa },
        contexto,
        expiraEn,
        momento,
      );
    } else {
      const boleto = Boleto.crearReserva({
        id: this.generadorId(),
        companyId: contexto.companyId,
        viajeId: datos.viajeId,
        pasajeroId: datos.pasajeroId,
        numeroAsiento: datos.numeroAsiento,
        expiraEn,
        ...metadatosTarifa,
      });

      const ocupado = await this.repositorio.existeAsientoOcupado(
        contexto.companyId,
        datos.viajeId,
        datos.numeroAsiento,
      );
      if (ocupado) {
        throw new AsientoOcupado();
      }
      guardado = await this.repositorio.guardar(boleto);
    }

    await this.enviarNotificacion
      ?.ejecutar(
        {
          usuarioId: guardado.pasajeroId,
          tipo: 'reserva_creada',
          titulo: 'Reserva creada',
          cuerpo: `Tu ${guardado.etiquetaUbicacion} fue reservado. Completa el pago antes de que expire.`,
          referenciaId: guardado.id,
        },
        contexto,
      )
      .catch(() => undefined);
    return guardado;
  }

  private async activosDelViaje(
    companyId: string,
    viajeId: string,
    ahora: Date,
  ): Promise<Boleto[]> {
    const todos = await this.repositorio.listar(companyId, { viajeId });
    return todos.filter(
      (b) =>
        b.getEstado !== 'cancelado' &&
        b.getEstado !== 'expirado' &&
        !b.estaVencido(ahora),
    );
  }

  private async reservarAsientoAutomatico(
    datos: {
      viajeId: string;
      pasajeroId: string;
      paradaOrigenId?: string;
      paradaDestinoId?: string;
      tarifaId?: string;
      precioPagado?: number;
      categoriaTarifa?: CategoriaTarifa;
      porcentajeDescuento?: number;
    },
    contexto: ContextoSeguridad,
    expiraEn: Date,
    ahora: Date,
  ): Promise<Boleto> {
    const capacidad = (await this.obtenerCapacidadViaje?.(
      contexto.companyId,
      datos.viajeId,
    )) ?? { asientos: 40, dePie: 0 };

    const activos = await this.activosDelViaje(
      contexto.companyId,
      datos.viajeId,
      ahora,
    );
    const ocupados = new Set(
      activos
        .filter((b) => b.getTipoUbicacion === 'asiento' && b.getNumeroAsiento !== null)
        .map((b) => b.getNumeroAsiento as number),
    );

    for (let asiento = 1; asiento <= capacidad.asientos; asiento++) {
      if (ocupados.has(asiento)) continue;
      try {
        const boleto = Boleto.crearReserva({
          id: this.generadorId(),
          companyId: contexto.companyId,
          viajeId: datos.viajeId,
          pasajeroId: datos.pasajeroId,
          numeroAsiento: asiento,
          expiraEn,
          paradaOrigenId: datos.paradaOrigenId,
          paradaDestinoId: datos.paradaDestinoId,
          tarifaId: datos.tarifaId,
          precioPagado: datos.precioPagado,
          categoriaTarifa: datos.categoriaTarifa,
          porcentajeDescuento: datos.porcentajeDescuento,
        });
        return await this.repositorio.guardar(boleto);
      } catch (error) {
        if (error instanceof AsientoOcupado) {
          continue;
        }
        throw error;
      }
    }

    throw new AsientoOcupado(
      'Todos los asientos están ocupados. Puedes solicitar un boleto de pie si hay cupo disponible.',
    );
  }

  private async reservarDePie(
    datos: {
      viajeId: string;
      pasajeroId: string;
      paradaOrigenId?: string;
      paradaDestinoId?: string;
      tarifaId?: string;
      precioPagado?: number;
      categoriaTarifa?: CategoriaTarifa;
      porcentajeDescuento?: number;
    },
    contexto: ContextoSeguridad,
    expiraEn: Date,
    ahora: Date,
  ): Promise<Boleto> {
    const capacidad = (await this.obtenerCapacidadViaje?.(
      contexto.companyId,
      datos.viajeId,
    )) ?? { asientos: 40, dePie: 0 };

    if (capacidad.dePie <= 0) {
      throw new AsientoOcupado('Este bus no admite pasajeros de pie.');
    }

    const activos = await this.activosDelViaje(
      contexto.companyId,
      datos.viajeId,
      ahora,
    );
    const ocupadosDePie = new Set(
      activos
        .filter((b) => b.getTipoUbicacion === 'de_pie' && b.getNumeroDePie !== undefined)
        .map((b) => b.getNumeroDePie as number),
    );

    for (let numeroDePie = 1; numeroDePie <= capacidad.dePie; numeroDePie++) {
      if (ocupadosDePie.has(numeroDePie)) continue;
      try {
        const boleto = Boleto.crearReservaDePie({
          id: this.generadorId(),
          companyId: contexto.companyId,
          viajeId: datos.viajeId,
          pasajeroId: datos.pasajeroId,
          numeroDePie,
          expiraEn,
          paradaOrigenId: datos.paradaOrigenId,
          paradaDestinoId: datos.paradaDestinoId,
          tarifaId: datos.tarifaId,
          precioPagado: datos.precioPagado,
          categoriaTarifa: datos.categoriaTarifa,
          porcentajeDescuento: datos.porcentajeDescuento,
        });
        return await this.repositorio.guardar(boleto);
      } catch (error) {
        if (error instanceof AsientoOcupado) {
          continue;
        }
        throw error;
      }
    }

    throw new AsientoOcupado(
      'No hay cupo disponible para pasajeros de pie en este viaje.',
    );
  }
}
