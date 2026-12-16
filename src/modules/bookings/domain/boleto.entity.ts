import { ErrorDominioBoleto } from './errores-dominio';

/** Tipo de ubicación del pasajero en el bus. */
export type TipoUbicacionBoleto = 'asiento' | 'de_pie';

/** Método de pago asociado al boleto. */
export type MetodoPagoBoleto = 'tarjeta' | 'efectivo';

/** Categoría de tarifa del pasajero (general 100% o medio pasaje 50%). */
export type CategoriaTarifa = 'general' | 'medio_pasaje';

/** Calcula el monto final aplicando 50% de descuento cuando corresponde. */
export function calcularMontoConCategoria(
  precioBase: number,
  categoria: CategoriaTarifa = 'general',
): { precioFinal: number; porcentajeDescuento: 0 | 50 } {
  const baseSegura = Number.isFinite(precioBase) && precioBase >= 0 ? precioBase : 0;
  if (categoria === 'medio_pasaje') {
    return {
      precioFinal: Math.round(baseSegura * 50) / 100,
      porcentajeDescuento: 50,
    };
  }
  return {
    precioFinal: Math.round(baseSegura * 100) / 100,
    porcentajeDescuento: 0,
  };
}

/** Datos para crear una reserva de asiento o de pie (T-15, RF-11, T-16). */
export interface DatosReserva {
  viajeId: string;
  pasajeroId: string;
  numeroAsiento?: number;
  tipoUbicacion?: TipoUbicacionBoleto;
  asignacionAutomatica?: boolean;
  paradaOrigenId?: string;
  paradaDestinoId?: string;
  categoriaTarifa?: CategoriaTarifa;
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

function validarNumeroDePie(numeroDePie: number): number {
  if (
    typeof numeroDePie !== 'number' ||
    !Number.isInteger(numeroDePie) ||
    numeroDePie < 1
  ) {
    throw new ErrorDominioBoleto(
      'El número de pasajero de pie debe ser un entero mayor a 0',
    );
  }
  if (numeroDePie > 50) {
    throw new ErrorDominioBoleto(
      'El número de pasajero de pie no puede superar 50',
    );
  }
  return numeroDePie;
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
  | 'pendiente_efectivo'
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
    private numeroAsiento: number | null,
    private estado: EstadoBoleto,
    private codigoQR?: string,
    private fechaUso?: Date,
    readonly creadoEn: Date = new Date(),
    /** Instante de expiración si no se paga; `null` si no aplica (T-16). */
    private expiraEn?: Date,
    private tipoUbicacion: TipoUbicacionBoleto = 'asiento',
    private numeroDePie?: number,
    private metodoPago: MetodoPagoBoleto = 'tarjeta',
    private aprobadoPorConductorId?: string,
    private aprobadoEfectivoEn?: Date,
    private paradaOrigenId?: string,
    private paradaDestinoId?: string,
    private tarifaId?: string,
    private precioPagado?: number,
    private categoriaTarifa: CategoriaTarifa = 'general',
    private porcentajeDescuento: number = 0,
  ) {}

  /** Crea un boleto en estado reservado (sin QR aún). */
  static crearReserva(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    pasajeroId: string;
    numeroAsiento: number;
    expiraEn?: Date;
    paradaOrigenId?: string;
    paradaDestinoId?: string;
    tarifaId?: string;
    precioPagado?: number;
    categoriaTarifa?: CategoriaTarifa;
    porcentajeDescuento?: number;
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
      'asiento',
      undefined,
      'tarjeta',
      undefined,
      undefined,
      datos.paradaOrigenId,
      datos.paradaDestinoId,
      datos.tarifaId,
      datos.precioPagado,
      datos.categoriaTarifa ?? 'general',
      datos.porcentajeDescuento ?? (datos.categoriaTarifa === 'medio_pasaje' ? 50 : 0),
    );
  }

  /** Crea un boleto de pie numerado en estado reservado (sin QR aún). */
  static crearReservaDePie(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    pasajeroId: string;
    numeroDePie: number;
    expiraEn?: Date;
    paradaOrigenId?: string;
    paradaDestinoId?: string;
    tarifaId?: string;
    precioPagado?: number;
    categoriaTarifa?: CategoriaTarifa;
    porcentajeDescuento?: number;
  }): Boleto {
    return new Boleto(
      datos.id,
      datos.companyId,
      validarViajeId(datos.viajeId),
      validarPasajeroId(datos.pasajeroId),
      null,
      'reservado',
      undefined,
      undefined,
      new Date(),
      datos.expiraEn,
      'de_pie',
      validarNumeroDePie(datos.numeroDePie),
      'tarjeta',
      undefined,
      undefined,
      datos.paradaOrigenId,
      datos.paradaDestinoId,
      datos.tarifaId,
      datos.precioPagado,
      datos.categoriaTarifa ?? 'general',
      datos.porcentajeDescuento ?? (datos.categoriaTarifa === 'medio_pasaje' ? 50 : 0),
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
    if (this.estado === 'pendiente_efectivo') {
      throw new ErrorDominioBoleto(
        'El boleto tiene un voucher pendiente de cobro en efectivo',
      );
    }
    // T-16: una reserva `reservado` ya vencida no se puede emitir (libera el asiento).
    if (this.estaVencido()) {
      throw new ErrorDominioBoleto('La reserva ha expirado (T-16, RF-12)');
    }
    this.codigoQR = validarCodigoQR(codigoQR);
    this.estado = 'emitido';
  }

  /** Genera un voucher QR para pagar en efectivo al abordar. */
  solicitarPagoEfectivo(codigoQR: string, expiraEn?: Date): void {
    if (this.estado !== 'reservado') {
      throw new ErrorDominioBoleto(
        `Solo una reserva pendiente puede solicitar pago en efectivo (estado actual: ${this.estado})`,
      );
    }
    if (this.estaVencido()) {
      throw new ErrorDominioBoleto('La reserva ha expirado (T-16, RF-12)');
    }
    this.codigoQR = validarCodigoQR(codigoQR);
    this.estado = 'pendiente_efectivo';
    this.metodoPago = 'efectivo';
    this.expiraEn = expiraEn;
  }

  /** Aprueba el cobro en efectivo por el conductor y valida el abordaje en un paso. */
  aprobarEfectivoYValidar(
    codigoQR: string,
    conductorId: string,
    viajeId: string,
  ): void {
    validarConductorId(conductorId);
    validarViajeId(viajeId);

    if (this.estado !== 'pendiente_efectivo') {
      throw new ErrorDominioBoleto(
        `El boleto no está pendiente de cobro en efectivo (estado actual: ${this.estado})`,
      );
    }
    if (this.codigoQR !== codigoQR) {
      throw new ErrorDominioBoleto('El código QR del voucher no es válido');
    }
    if (this.viajeId !== viajeId) {
      throw new ErrorDominioBoleto('El boleto no pertenece a este viaje');
    }

    const ahora = new Date();
    this.estado = 'usado';
    this.metodoPago = 'efectivo';
    this.aprobadoPorConductorId = conductorId;
    this.aprobadoEfectivoEn = ahora;
    this.fechaUso = ahora;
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

  get getNumeroAsiento(): number | null {
    return this.numeroAsiento;
  }

  get getTipoUbicacion(): TipoUbicacionBoleto {
    return this.tipoUbicacion;
  }

  get getNumeroDePie(): number | undefined {
    return this.numeroDePie;
  }

  get getMetodoPago(): MetodoPagoBoleto {
    return this.metodoPago;
  }

  get getAprobadoPorConductorId(): string | undefined {
    return this.aprobadoPorConductorId;
  }

  get getAprobadoEfectivoEn(): Date | undefined {
    return this.aprobadoEfectivoEn;
  }

  get etiquetaUbicacion(): string {
    if (this.tipoUbicacion === 'de_pie') {
      return `De pie #${this.numeroDePie ?? 1}`;
    }
    return `Asiento ${this.numeroAsiento ?? '-'}`;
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

  get getParadaOrigenId(): string | undefined {
    return this.paradaOrigenId;
  }

  get getParadaDestinoId(): string | undefined {
    return this.paradaDestinoId;
  }

  get getTarifaId(): string | undefined {
    return this.tarifaId;
  }

  get getPrecioPagado(): number | undefined {
    return this.precioPagado;
  }

  get getCategoriaTarifa(): CategoriaTarifa {
    return this.categoriaTarifa;
  }

  get getPorcentajeDescuento(): number {
    return this.porcentajeDescuento;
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
    numeroAsiento: number | null;
    estado: EstadoBoleto;
    codigoQR?: string;
    fechaUso?: Date;
    creadoEn: Date;
    expiraEn?: Date;
    tipoUbicacion?: TipoUbicacionBoleto;
    numeroDePie?: number;
    metodoPago?: MetodoPagoBoleto;
    aprobadoPorConductorId?: string;
    aprobadoEfectivoEn?: Date;
    paradaOrigenId?: string;
    paradaDestinoId?: string;
    tarifaId?: string;
    precioPagado?: number;
    categoriaTarifa?: CategoriaTarifa;
    porcentajeDescuento?: number;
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
      datos.tipoUbicacion ?? 'asiento',
      datos.numeroDePie,
      datos.metodoPago ?? 'tarjeta',
      datos.aprobadoPorConductorId,
      datos.aprobadoEfectivoEn,
      datos.paradaOrigenId,
      datos.paradaDestinoId,
      datos.tarifaId,
      datos.precioPagado,
      datos.categoriaTarifa ?? 'general',
      datos.porcentajeDescuento ?? (datos.categoriaTarifa === 'medio_pasaje' ? 50 : 0),
    );
  }
}
