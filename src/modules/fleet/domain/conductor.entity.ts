import { ErrorDominioConductor } from './errores-dominio';

/** Datos para dar de alta o editar un conductor (RF-33). */
export interface DatosConductor {
  nombre: string;
  licencia: string;
  telefono?: string | null;
  usuarioId?: string | null;
}

const PATRON_LICENCIA = /^[A-Z0-9][A-Z0-9-]{3,29}$/;
const PATRON_TELEFONO = /^[0-9+\-\s()]{6,25}$/;

function validarNombre(nombre: string): string {
  if (typeof nombre !== 'string' || nombre.trim().length < 2) {
    throw new ErrorDominioConductor(
      'El nombre del conductor es obligatorio (mínimo 2 caracteres)',
    );
  }
  const limpio = nombre.trim();
  if (limpio.length > 150) {
    throw new ErrorDominioConductor(
      'El nombre del conductor no puede superar 150 caracteres',
    );
  }
  return limpio;
}

/** Normaliza y valida el número de licencia del conductor. */
export function normalizarLicencia(licencia: string): string {
  if (typeof licencia !== 'string') {
    throw new ErrorDominioConductor('La licencia del conductor es obligatoria');
  }
  const limpia = licencia.trim().toUpperCase();
  if (!PATRON_LICENCIA.test(limpia)) {
    throw new ErrorDominioConductor(
      'La licencia debe tener entre 4 y 30 caracteres alfanuméricos o guiones',
    );
  }
  return limpia;
}

function normalizarTelefono(telefono?: string | null): string | null {
  if (telefono === undefined || telefono === null) {
    return null;
  }
  const limpio = telefono.trim();
  if (limpio.length === 0) {
    return null;
  }
  if (!PATRON_TELEFONO.test(limpio)) {
    throw new ErrorDominioConductor('El teléfono de contacto no es válido');
  }
  return limpio;
}

/**
 * Entidad Conductor de la flota de una compañía (T-11, RF-33).
 * Reglas puras sin dependencias externas (§8 de AGENTS.md).
 */
export class Conductor {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    private nombre: string,
    private licencia: string,
    private telefono: string | null,
    private usuarioId: string | null,
    private activo: boolean,
    private correo: string | null = null,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    nombre: string;
    licencia: string;
    telefono?: string | null;
    usuarioId?: string | null;
  }): Conductor {
    return new Conductor(
      datos.id,
      datos.companyId,
      validarNombre(datos.nombre),
      normalizarLicencia(datos.licencia),
      normalizarTelefono(datos.telefono),
      datos.usuarioId ?? null,
      true,
    );
  }

  /** Reconstruye un conductor desde persistencia. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    nombre: string;
    licencia: string;
    telefono: string | null;
    usuarioId: string | null;
    activo: boolean;
    correo?: string | null;
  }): Conductor {
    return new Conductor(
      datos.id,
      datos.companyId,
      datos.nombre,
      datos.licencia,
      datos.telefono,
      datos.usuarioId,
      datos.activo,
      datos.correo ?? null,
    );
  }

  get correoUsuario(): string | null {
    return this.correo;
  }

  get nombreConductor(): string {
    return this.nombre;
  }

  get numeroLicencia(): string {
    return this.licencia;
  }

  get telefonoContacto(): string | null {
    return this.telefono;
  }

  get usuarioVinculadoId(): string | null {
    return this.usuarioId;
  }

  get estaActivo(): boolean {
    return this.activo;
  }

  /** Edita los datos del conductor validando invariantes (RF-33). */
  editar(datos: DatosConductor): void {
    this.nombre = validarNombre(datos.nombre);
    this.licencia = normalizarLicencia(datos.licencia);
    if (datos.telefono !== undefined) {
      this.telefono = normalizarTelefono(datos.telefono);
    }
    if (datos.usuarioId !== undefined) {
      this.usuarioId = datos.usuarioId;
    }
  }

  /** Desactiva al conductor; impide asignarlo a viajes nuevos (RF-33). */
  desactivar(): void {
    this.activo = false;
  }

  /** Reactiva al conductor. */
  activar(): void {
    this.activo = true;
  }
}
