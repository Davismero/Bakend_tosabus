import { ErrorDominioViaje } from './errores-dominio';

/** Datos para dar de alta o editar un viaje (RF-34). */
export interface DatosViaje {
  rutaId: string;
  busId: string;
  conductorId: string;
  fechaHoraSalida: Date;
  fechaHoraLlegada: Date;
  precio: number;
  moneda?: string;
}

const PATRON_MONEDA = /^[A-Z]{3}$/;

function validarRutaId(rutaId: string): string {
  if (typeof rutaId !== 'string' || rutaId.trim().length === 0) {
    throw new ErrorDominioViaje('El ID de ruta es obligatorio');
  }
  return rutaId.trim();
}

function validarBusId(busId: string): string {
  if (typeof busId !== 'string' || busId.trim().length === 0) {
    throw new ErrorDominioViaje('El ID de bus es obligatorio');
  }
  return busId.trim();
}

function validarConductorId(conductorId: string): string {
  if (typeof conductorId !== 'string' || conductorId.trim().length === 0) {
    throw new ErrorDominioViaje('El ID de conductor es obligatorio');
  }
  return conductorId.trim();
}

function validarFechaHoraSalida(fechaHoraSalida: Date): Date {
  if (!(fechaHoraSalida instanceof Date) || isNaN(fechaHoraSalida.getTime())) {
    throw new ErrorDominioViaje('La fecha y hora de salida es obligatoria');
  }
  return fechaHoraSalida;
}

function validarFechaHoraLlegada(
  fechaHoraLlegada: Date,
  fechaHoraSalida: Date,
): Date {
  if (
    !(fechaHoraLlegada instanceof Date) ||
    isNaN(fechaHoraLlegada.getTime())
  ) {
    throw new ErrorDominioViaje('La fecha y hora de llegada es obligatoria');
  }
  if (fechaHoraLlegada <= fechaHoraSalida) {
    throw new ErrorDominioViaje(
      'La hora de llegada debe ser posterior a la hora de salida',
    );
  }
  return fechaHoraLlegada;
}

function validarPrecio(precio: number): number {
  if (
    typeof precio !== 'number' ||
    !Number.isFinite(precio) ||
    precio < 0
  ) {
    throw new ErrorDominioViaje(
      'El precio debe ser un número mayor o igual a 0',
    );
  }
  return precio;
}

function validarMoneda(moneda?: string): string {
  if (!moneda) {
    return 'USD';
  }
  const limpia = moneda.trim().toUpperCase();
  if (!PATRON_MONEDA.test(limpia)) {
    throw new ErrorDominioViaje(
      'La moneda debe tener 3 letras mayúsculas (ej. USD)',
    );
  }
  return limpia;
}

/**
 * Entidad Viaje de la flota de una compañía (T-12, RF-34).
 * Reglas puras sin dependencias externas (§8 de AGENTS.md).
 */
export class Viaje {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    private rutaId: string,
    private busId: string,
    private conductorId: string,
    private fechaHoraSalida: Date,
    private fechaHoraLlegada: Date,
    private precio: number,
    private moneda: string,
    private estado: 'programado' | 'en_curso' | 'completado' | 'cancelado',
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    busId: string;
    conductorId: string;
    fechaHoraSalida: Date;
    fechaHoraLlegada: Date;
    precio: number;
    moneda?: string;
  }): Viaje {
    const fechaSalida = validarFechaHoraSalida(datos.fechaHoraSalida);
    const fechaLlegada = validarFechaHoraLlegada(
      datos.fechaHoraLlegada,
      fechaSalida,
    );
    return new Viaje(
      datos.id,
      datos.companyId,
      validarRutaId(datos.rutaId),
      validarBusId(datos.busId),
      validarConductorId(datos.conductorId),
      fechaSalida,
      fechaLlegada,
      validarPrecio(datos.precio),
      validarMoneda(datos.moneda),
      'programado',
    );
  }

  /** Reconstruye un viaje desde persistencia. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    busId: string;
    conductorId: string;
    fechaHoraSalida: Date;
    fechaHoraLlegada: Date;
    precio: number;
    moneda: string;
    estado: 'programado' | 'en_curso' | 'completado' | 'cancelado';
  }): Viaje {
    return new Viaje(
      datos.id,
      datos.companyId,
      datos.rutaId,
      datos.busId,
      datos.conductorId,
      datos.fechaHoraSalida,
      datos.fechaHoraLlegada,
      datos.precio,
      datos.moneda,
      datos.estado,
    );
  }

  get idRuta(): string {
    return this.rutaId;
  }

  get idBus(): string {
    return this.busId;
  }

  get idConductor(): string {
    return this.conductorId;
  }

  get horaSalida(): Date {
    return this.fechaHoraSalida;
  }

  get horaLlegada(): Date {
    return this.fechaHoraLlegada;
  }

  get valorPrecio(): number {
    return this.precio;
  }

  get tipoMoneda(): string {
    return this.moneda;
  }

  get estadoViaje(): 'programado' | 'en_curso' | 'completado' | 'cancelado' {
    return this.estado;
  }

  /** Indica si el viaje ya inició y no ha terminado. */
  get estaEnCurso(): boolean {
    const ahora = new Date();
    return (
      this.estado === 'en_curso' ||
      (this.estado === 'programado' &&
        ahora >= this.fechaHoraSalida &&
        ahora < this.fechaHoraLlegada)
    );
  }

  /** Edita los datos del viaje validando invariantes (RF-34). */
  editar(datos: DatosViaje): void {
    const fechaSalida = validarFechaHoraSalida(datos.fechaHoraSalida);
    const fechaLlegada = validarFechaHoraLlegada(
      datos.fechaHoraLlegada,
      fechaSalida,
    );
    this.rutaId = validarRutaId(datos.rutaId);
    this.busId = validarBusId(datos.busId);
    this.conductorId = validarConductorId(datos.conductorId);
    this.fechaHoraSalida = fechaSalida;
    this.fechaHoraLlegada = fechaLlegada;
    this.precio = validarPrecio(datos.precio);
    this.moneda = validarMoneda(datos.moneda);
  }

  /** Marca el viaje como iniciado (RF-34). */
  iniciar(): void {
    if (this.estado !== 'programado') {
      throw new ErrorDominioViaje(
        'Solo se puede iniciar un viaje programado',
      );
    }
    this.estado = 'en_curso';
  }

  /** Marca el viaje como completado (RF-34). */
  completar(): void {
    if (this.estado !== 'en_curso') {
      throw new ErrorDominioViaje(
        'Solo se puede completar un viaje en curso',
      );
    }
    this.estado = 'completado';
  }

  /** Cancela el viaje (RF-34). */
  cancelar(): void {
    if (this.estado === 'completado') {
      throw new ErrorDominioViaje(
        'No se puede cancelar un viaje ya completado',
      );
    }
    this.estado = 'cancelado';
  }

  /** Reacciva un viaje cancelado (RF-34). */
  reactivar(): void {
    if (this.estado !== 'cancelado') {
      throw new ErrorDominioViaje(
        'Solo se puede reactivar un viaje cancelado',
      );
    }
    this.estado = 'programado';
  }

  /** Reinicia un viaje completado para volver a realizar el recorrido. */
  reiniciar(): void {
    if (this.estado !== 'completado') {
      throw new ErrorDominioViaje(
        'Solo se puede reiniciar un viaje completado',
      );
    }
    this.estado = 'programado';
  }
}
