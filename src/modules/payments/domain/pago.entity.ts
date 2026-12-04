import { ErrorDominioPago } from './errores-dominio';

export type EstadoPago =
  | 'pendiente'
  | 'aprobado'
  | 'rechazado'
  | 'anulado'
  | 'reembolsado';

const PATRON_MONEDA = /^[A-Z]{3}$/;

function textoObligatorio(valor: string, mensaje: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new ErrorDominioPago(mensaje);
  }
  return valor.trim();
}

function validarMonto(monto: number): number {
  if (typeof monto !== 'number' || !Number.isFinite(monto) || monto <= 0) {
    throw new ErrorDominioPago('El monto del pago debe ser mayor a 0');
  }
  return Math.round(monto * 100) / 100;
}

function validarMoneda(moneda?: string): string {
  if (!moneda) {
    return 'USD';
  }
  const limpia = moneda.trim().toUpperCase();
  if (!PATRON_MONEDA.test(limpia)) {
    throw new ErrorDominioPago(
      'La moneda debe tener 3 letras mayúsculas (ej. USD)',
    );
  }
  return limpia;
}

/**
 * Entidad Pago del dominio TosaBus (T-28, RF-17, RF-22).
 * Reglas puras sin NestJS, ORM ni SDKs externos (§8).
 * Nunca almacena datos de tarjeta (RF-22): solo referencia de la pasarela.
 */
export class Pago {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly boletoId: string,
    readonly pasajeroId: string,
    readonly monto: number,
    readonly moneda: string,
    private estado: EstadoPago,
    readonly proveedor: string,
    private referenciaExterna: string,
    readonly claveIdempotencia: string,
    private motivoFallo: string | undefined,
    readonly creadoEn: Date,
    private actualizadoEn: Date,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    boletoId: string;
    pasajeroId: string;
    monto: number;
    moneda?: string;
    proveedor: string;
    referenciaExterna: string;
    claveIdempotencia: string;
    ahora?: Date;
  }): Pago {
    const ahora = datos.ahora ?? new Date();
    return new Pago(
      textoObligatorio(datos.id, 'El ID del pago es obligatorio'),
      textoObligatorio(datos.companyId, 'El ID de la compañía es obligatorio'),
      textoObligatorio(datos.boletoId, 'El ID del boleto es obligatorio'),
      textoObligatorio(datos.pasajeroId, 'El ID del pasajero es obligatorio'),
      validarMonto(datos.monto),
      validarMoneda(datos.moneda),
      'pendiente',
      textoObligatorio(datos.proveedor, 'El proveedor de pago es obligatorio'),
      textoObligatorio(
        datos.referenciaExterna,
        'La referencia externa de la pasarela es obligatoria',
      ),
      textoObligatorio(
        datos.claveIdempotencia,
        'La clave de idempotencia es obligatoria',
      ),
      undefined,
      ahora,
      ahora,
    );
  }

  static restaurar(datos: {
    id: string;
    companyId: string;
    boletoId: string;
    pasajeroId: string;
    monto: number;
    moneda: string;
    estado: EstadoPago;
    proveedor: string;
    referenciaExterna: string;
    claveIdempotencia: string;
    motivoFallo?: string;
    creadoEn: Date;
    actualizadoEn: Date;
  }): Pago {
    return new Pago(
      datos.id,
      datos.companyId,
      datos.boletoId,
      datos.pasajeroId,
      datos.monto,
      datos.moneda,
      datos.estado,
      datos.proveedor,
      datos.referenciaExterna,
      datos.claveIdempotencia,
      datos.motivoFallo,
      datos.creadoEn,
      datos.actualizadoEn,
    );
  }

  get estadoActual(): EstadoPago {
    return this.estado;
  }

  get referenciaPasarela(): string {
    return this.referenciaExterna;
  }

  get motivoRechazo(): string | undefined {
    return this.motivoFallo;
  }

  get fechaActualizacion(): Date {
    return this.actualizadoEn;
  }

  /** Marca el pago como aprobado tras confirmación de la pasarela. */
  marcarAprobado(referenciaExterna?: string, ahora: Date = new Date()): void {
    if (this.estado === 'aprobado') {
      return;
    }
    if (this.estado !== 'pendiente') {
      throw new ErrorDominioPago(
        `No se puede aprobar un pago en estado ${this.estado}`,
      );
    }
    if (referenciaExterna && referenciaExterna.trim().length > 0) {
      this.referenciaExterna = referenciaExterna.trim();
    }
    this.estado = 'aprobado';
    this.motivoFallo = undefined;
    this.actualizadoEn = ahora;
  }

  /** Marca el pago como rechazado con un motivo legible. */
  marcarRechazado(motivo: string, ahora: Date = new Date()): void {
    if (this.estado === 'aprobado') {
      throw new ErrorDominioPago('No se puede rechazar un pago ya aprobado');
    }
    this.estado = 'rechazado';
    this.motivoFallo = textoObligatorio(
      motivo,
      'El motivo de rechazo es obligatorio',
    );
    this.actualizadoEn = ahora;
  }

  /** Anula un intento de pago pendiente (T-32, RF-21). */
  marcarAnulado(motivo = 'Pago anulado', ahora: Date = new Date()): void {
    if (this.estado === 'anulado') {
      return;
    }
    if (this.estado !== 'pendiente') {
      throw new ErrorDominioPago(
        `No se puede anular un pago en estado ${this.estado}`,
      );
    }
    this.estado = 'anulado';
    this.motivoFallo = textoObligatorio(
      motivo,
      'El motivo de anulación es obligatorio',
    );
    this.actualizadoEn = ahora;
  }

  /** Marca como reembolsado un pago previamente aprobado (T-32, RF-21). */
  marcarReembolsado(
    referenciaReembolso: string,
    motivo: string,
    ahora: Date = new Date(),
  ): void {
    if (this.estado === 'reembolsado') {
      return;
    }
    if (this.estado !== 'aprobado') {
      throw new ErrorDominioPago(
        `Solo se puede reembolsar un pago aprobado (estado actual: ${this.estado})`,
      );
    }
    this.referenciaExterna = textoObligatorio(
      referenciaReembolso,
      'La referencia de reembolso es obligatoria',
    );
    this.estado = 'reembolsado';
    this.motivoFallo = textoObligatorio(
      motivo,
      'El motivo de reembolso es obligatorio',
    );
    this.actualizadoEn = ahora;
  }
}
