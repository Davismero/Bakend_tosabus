import { ErrorDominioBoleto } from './errores-dominio';

/** Datos para crear una reserva de asiento (T-15, RF-11, T-16). */
export interface DatosReserva {
  viajeId: string;
  pasajeroId: string;
  numeroAsiento: number;
  /** Instante de expiración de la reserva sin pago (T-16, RF-12). */
  expiraEn?: Date;
}

/** Datos para validar un boleto por QR (T-20, RF-16). */
export interface DatosValidacionQR {
  codigoQR: string;
  conductorId: string;
  viajeId?: string;
}

const PATRON_CODIGO_QR = /^TSB-[A-Z0-9]{8}-[A-Z0-9]{8}$/;

function validarViajeId(viajeId: string): string {
  if (typeof viajeId !== 'string' || viajeId.trim().length === 0) {
    throw new ErrorDominioBoleto('El ID de viaje es obligatorio');
  }
  return viajeId.trim();
}

function validarPasajeroId(pasajeroId: string): string {
  if (typeof pasajeroId !== 'string' || pasajeroId.trim().length === 0) {
    throw new ErrorDominioBoleto('El ID de pasajero es obligatorio');
  }
  return pasajeroId.trim();
}

function validarNumeroAsiento(numeroAsiento: number): number {
  if (
    typeof numeroAsiento !== 'number' ||
    !Number.isInteger(numeroAsiento) ||
    numeroAsiento < 1
  ) {
    throw new ErrorDominioBoleto(
      'El número de asiento debe ser un entero mayor a 0',
    );
  }
  if (numeroAsiento > 100) {
    throw new ErrorDominioBoleto('El número de asiento no puede superar 100');
  }
  return numeroAsiento;
}

function validarCodigoQR(codigoQR: string): string {
  if (typeof codigoQR !== 'string' || !PATRON_CODIGO_QR.test(codigoQR)) {
    throw new ErrorDominioBoleto(
      'El código QR debe tener el formato TSB-XXXXXXXX-XXXXXXXX',
    );
  }
  return codigoQR.trim();
}

function validarConductorId(conductorId: string): string {
  if (typeof conductorId !== 'string' || conductorId.trim().length === 0) {
    throw new ErrorDominioBoleto('El ID del conductor es obligatorio');
  }
  return conductorId.trim();
}

/**
 * Estados posibles de un boleto (RF-10, RF-13, T-16).
 */
export type EstadoBoleto =
  | 'reservado'
  | 'pagado'
  | 'emitido'
  | 'usado'
  | 'cancelado'
  | 'expirado';

/**
 * Entidad Boleto de TosaBus (T-15, T-17, T-20, RF-10, RF-13, RF-22).
 * Reglas puras sin dependencias externas (§8 de AGENTS.md).
 */
export class Boleto {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly viajeId: string,
    readonly pasajeroId: string,
    private numeroAsiento: number,
    private estado: EstadoBoleto,
    private codigoQR?: string,
    private fechaUso?: Date,
    readonly creadoEn: Date = new Date(),
    /** Instante de expiración si no se paga; `null` si no aplica (T-16). */
    private expiraEn?: Date,
  ) {}

  /** Crea un boleto en estado reservado (sin QR aún). */
  static crearReserva(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    pasajeroId: string;
    numeroAsiento: number;
    expiraEn?: Date;
  }): Boleto {
    return new Boleto(
      datos.id,
      datos.companyId,
      validarViajeId(datos.viajeId),
      validarPasajeroId(datos.pasajeroId),
      validarNumeroAsiento(datos.numeroAsiento),
      'reservado',
      undefined,
      undefined,
      new Date(),
      datos.expiraEn,
    );
  }

  /** Emitir boleto con código QR (pago confirmado). */
  emitir(codigoQR: string): void {
    if (this.estado === 'usado') {
      throw new ErrorDominioBoleto('No se puede emitir un boleto ya usado');
    }
    if (this.estado === 'cancelado') {
      throw new ErrorDominioBoleto('No se puede emitir un boleto cancelado');
    }
    if (this.estado === 'expirado') {
      throw new ErrorDominioBoleto('No se puede emitir un boleto expirado');
    }
    // T-16: una reserva `reservado` ya vencida no se puede emitir (libera el asiento).
    if (this.estaVencido()) {
      throw new ErrorDominioBoleto('La reserva ha expirado (T-16, RF-12)');
    }
    this.codigoQR = validarCodigoQR(codigoQR);
    this.estado = 'emitido';
  }

  /** Validar el código QR por el conductor (T-20, RF-16). */
  validarQR(codigoQR: string, conductorId: string, viajeId: string): void {
    validarConductorId(conductorId);
    validarViajeId(viajeId);

    if (this.estado !== 'emitido') {
      throw new ErrorDominioBoleto(
        `El boleto no está emitido (estado actual: ${this.estado})`,
      );
    }

    if (this.codigoQR !== codigoQR) {
      throw new ErrorDominioBoleto('El código QR no es válido');
    }

    if (this.viajeId !== viajeId) {
      throw new ErrorDominioBoleto('El boleto no pertenece a este viaje');
    }

    this.estado = 'usado';
    this.fechaUso = new Date();
  }

  /** Cancelar el boleto y liberar el asiento (T-18, RF-14). */
  cancelar(): void {
    if (this.estado === 'usado') {
      throw new ErrorDominioBoleto('No se puede cancelar un boleto ya usado');
    }
    if (this.estado === 'cancelado') {
      throw new ErrorDominioBoleto('El boleto ya está cancelado');
    }
    if (this.estado === 'expirado') {
      throw new ErrorDominioBoleto('No se puede cancelar una reserva expirada');
    }
    this.estado = 'cancelado';
  }

  get getNumeroAsiento(): number {
    return this.numeroAsiento;
  }

  get getEstado(): EstadoBoleto {
    return this.estado;
  }

  get getCodigoQR(): string | undefined {
    return this.codigoQR;
  }

  get getFechaUso(): Date | undefined {
    return this.fechaUso;
  }

  /** Instante de expiración de la reserva sin pago, si aplica (T-16). */
  get getExpiraEn(): Date | undefined {
    return this.expiraEn;
  }

  /** `reservado` vencida si `expira_en` ya pasó; otros estados no expiran (T-16, RF-12). */
  estaVencido(ahora: Date = new Date()): boolean {
    return (
      this.estado === 'reservado' &&
      this.expiraEn !== undefined &&
      this.expiraEn.getTime() <= ahora.getTime()
    );
  }

  /** Expira una reserva vencida, liberando el asiento (T-16, RF-12). */
  expirar(ahora: Date = new Date()): void {
    if (this.estado !== 'reservado') {
      throw new ErrorDominioBoleto(
        `No se puede expirar un boleto en estado ${this.estado}`,
      );
    }
    if (!this.estaVencido(ahora)) {
      throw new ErrorDominioBoleto('La reserva aún no ha vencido');
    }
    this.estado = 'expirado';
  }

  /** Reconstruye un boleto desde persistencia. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    pasajeroId: string;
    numeroAsiento: number;
    estado: EstadoBoleto;
    codigoQR?: string;
    fechaUso?: Date;
    creadoEn: Date;
    expiraEn?: Date;
  }): Boleto {
    return new Boleto(
      datos.id,
      datos.companyId,
      datos.viajeId,
      datos.pasajeroId,
      datos.numeroAsiento,
      datos.estado,
      datos.codigoQR,
      datos.fechaUso,
      datos.creadoEn,
      datos.expiraEn,
    );
  }
}
