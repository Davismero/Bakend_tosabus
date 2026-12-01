import { ErrorDominioBus } from './errores-dominio';

/** Estados operativos permitidos para un bus (RF-32). */
export const ESTADOS_BUS = ['activo', 'mantenimiento', 'inactivo'] as const;

export type EstadoBus = (typeof ESTADOS_BUS)[number];

/** Datos para dar de alta o editar un bus (RF-32). */
export interface DatosBus {
  placa: string;
  capacidad: number;
  estado?: EstadoBus;
}

const PATRON_PLACA = /^[A-Z0-9][A-Z0-9-]{2,19}$/;

/** Normaliza y valida la placa de un bus. */
export function normalizarPlaca(placa: string): string {
  if (typeof placa !== 'string') {
    throw new ErrorDominioBus('La placa del bus es obligatoria');
  }
  const limpia = placa.trim().toUpperCase();
  if (!PATRON_PLACA.test(limpia)) {
    throw new ErrorDominioBus(
      'La placa debe tener entre 3 y 20 caracteres alfanuméricos o guiones',
    );
  }
  return limpia;
}

function validarCapacidad(capacidad: number): number {
  if (!Number.isInteger(capacidad) || capacidad < 1 || capacidad > 120) {
    throw new ErrorDominioBus(
      'La capacidad del bus debe ser un entero entre 1 y 120 asientos',
    );
  }
  return capacidad;
}

function validarEstado(estado: EstadoBus): EstadoBus {
  if (!ESTADOS_BUS.includes(estado)) {
    throw new ErrorDominioBus(
      `Estado de bus inválido. Valores permitidos: ${ESTADOS_BUS.join(', ')}`,
    );
  }
  return estado;
}

/**
 * Entidad Bus de la flota de una compañía (T-10, RF-32).
 * Reglas puras sin dependencias externas (§8 de AGENTS.md).
 */
export class Bus {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    private placa: string,
    private capacidad: number,
    private estado: EstadoBus,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    placa: string;
    capacidad: number;
    estado?: EstadoBus;
  }): Bus {
    return new Bus(
      datos.id,
      datos.companyId,
      normalizarPlaca(datos.placa),
      validarCapacidad(datos.capacidad),
      validarEstado(datos.estado ?? 'activo'),
    );
  }

  /** Reconstruye un bus desde persistencia. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    placa: string;
    capacidad: number;
    estado: EstadoBus;
  }): Bus {
    return new Bus(
      datos.id,
      datos.companyId,
      datos.placa,
      datos.capacidad,
      datos.estado,
    );
  }

  get placaBus(): string {
    return this.placa;
  }

  get capacidadAsientos(): number {
    return this.capacidad;
  }

  get estadoActual(): EstadoBus {
    return this.estado;
  }

  get estaActivo(): boolean {
    return this.estado === 'activo';
  }

  /** Un bus desactivado o en mantenimiento no se asigna a viajes nuevos (RF-32). */
  get esAsignableAViaje(): boolean {
    return this.estado === 'activo';
  }

  /** Edita placa, capacidad y opcionalmente estado (RF-32). */
  editar(datos: DatosBus): void {
    this.placa = normalizarPlaca(datos.placa);
    this.capacidad = validarCapacidad(datos.capacidad);
    if (datos.estado !== undefined) {
      this.estado = validarEstado(datos.estado);
    }
  }

  /** Desactiva el bus; deja de poder asignarse a viajes nuevos (RF-32). */
  desactivar(): void {
    this.estado = 'inactivo';
  }
}
