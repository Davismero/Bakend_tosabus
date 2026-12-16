import { ErrorDominioBus } from './errores-dominio';

/** Datos para dar de alta o editar un bus (RF-32). */
export interface DatosBus {
  placa: string;
  modelo: string;
  capacidad: number;
  capacidadDePie?: number;
}

/** Estados operativos que expone la API de flota (RF-32). */
export const ESTADOS_BUS = ['activo', 'inactivo'] as const;
export type EstadoBus = (typeof ESTADOS_BUS)[number];

const PATRON_PLACA = /^[A-Z0-9-]{3,10}$/;

function validarPlaca(placa: string): string {
  if (typeof placa !== 'string' || placa.trim().length === 0) {
    throw new ErrorDominioBus('La placa del bus es obligatoria');
  }
  const limpia = placa.trim().toUpperCase();
  if (!PATRON_PLACA.test(limpia)) {
    throw new ErrorDominioBus(
      'La placa debe tener entre 3 y 10 caracteres alfanuméricos o guiones',
    );
  }
  return limpia;
}

function validarModelo(modelo: string): string {
  if (typeof modelo !== 'string' || modelo.trim().length < 2) {
    throw new ErrorDominioBus(
      'El modelo del bus es obligatorio (mínimo 2 caracteres)',
    );
  }
  const limpio = modelo.trim();
  if (limpio.length > 100) {
    throw new ErrorDominioBus(
      'El modelo del bus no puede superar 100 caracteres',
    );
  }
  return limpio;
}

function validarCapacidad(capacidad: number): number {
  if (
    typeof capacidad !== 'number' ||
    !Number.isInteger(capacidad) ||
    capacidad < 1
  ) {
    throw new ErrorDominioBus(
      'La capacidad del bus debe ser un número entero mayor a 0',
    );
  }
  if (capacidad > 100) {
    throw new ErrorDominioBus(
      'La capacidad del bus no puede superar 100 asientos',
    );
  }
  return capacidad;
}

function validarCapacidadDePie(capacidadDePie: number | undefined): number {
  const valor = capacidadDePie ?? 0;
  if (
    typeof valor !== 'number' ||
    !Number.isInteger(valor) ||
    valor < 0
  ) {
    throw new ErrorDominioBus(
      'La capacidad de pie debe ser un número entero mayor o igual a 0',
    );
  }
  if (valor > 50) {
    throw new ErrorDominioBus(
      'La capacidad de pie no puede superar 50 pasajeros',
    );
  }
  return valor;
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
    private modelo: string,
    private capacidad: number,
    private activo: boolean,
    private capacidadDePie: number = 0,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    placa: string;
    modelo: string;
    capacidad: number;
    capacidadDePie?: number;
  }): Bus {
    return new Bus(
      datos.id,
      datos.companyId,
      validarPlaca(datos.placa),
      validarModelo(datos.modelo),
      validarCapacidad(datos.capacidad),
      true,
      validarCapacidadDePie(datos.capacidadDePie),
    );
  }

  /** Reconstruye un bus desde persistencia. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    placa: string;
    modelo: string;
    capacidad: number;
    activo: boolean;
    capacidadDePie?: number;
  }): Bus {
    return new Bus(
      datos.id,
      datos.companyId,
      datos.placa,
      datos.modelo,
      datos.capacidad,
      datos.activo,
      datos.capacidadDePie ?? 0,
    );
  }

  get numeroPlaca(): string {
    return this.placa;
  }

  get nombreModelo(): string {
    return this.modelo;
  }

  get capacidadAsientos(): number {
    return this.capacidad;
  }

  get capacidadPasajerosDePie(): number {
    return this.capacidadDePie;
  }

  get estaActivo(): boolean {
    return this.activo;
  }

  /** Edita los datos del bus validando invariantes (RF-32). */
  editar(datos: DatosBus): void {
    this.placa = validarPlaca(datos.placa);
    this.modelo = validarModelo(datos.modelo);
    this.capacidad = validarCapacidad(datos.capacidad);
    if (datos.capacidadDePie !== undefined) {
      this.capacidadDePie = validarCapacidadDePie(datos.capacidadDePie);
    }
  }

  /** Desactiva el bus; no podrá asignarse a viajes nuevos (RF-32). */
  desactivar(): void {
    this.activo = false;
  }

  /** Reactiva el bus. */
  activar(): void {
    this.activo = true;
  }
}
