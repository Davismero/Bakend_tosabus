import { ErrorDominioRuta } from './errores-dominio';

/** Datos necesarios para crear o editar una parada (RF-05, RF-08). */
export interface DatosParada {
  nombre: string;
  direccion: string;
  latitud: number;
  longitud: number;
}

/**
 * Entidad Parada del dominio TosaBus.
 * Reglas puras, sin NestJS, ORM ni SDKs externos (§8 de AGENTS.md).
 * El `orden` empieza en 1 y se asigna al añadir la parada a una ruta.
 */
export class Parada {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly rutaId: string,
    private nombre: string,
    private direccion: string,
    private latitud: number,
    private longitud: number,
    private orden: number,
  ) {}

  /** Crea una parada validando coordenadas y textos. El orden se fija después. */
  static crear(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    nombre: string;
    direccion: string;
    latitud: number;
    longitud: number;
    orden?: number;
  }): Parada {
    validarTexto(datos.nombre, 'El nombre de la parada es obligatorio');
    validarTexto(datos.direccion, 'La dirección de la parada es obligatoria');
    validarCoordenadas(datos.latitud, datos.longitud);
    const orden = datos.orden ?? 0;
    if (!Number.isInteger(orden) || orden < 0) {
      throw new ErrorDominioRuta('El orden de la parada debe ser entero ≥ 0');
    }
    return new Parada(
      datos.id,
      datos.companyId,
      datos.rutaId,
      datos.nombre.trim(),
      datos.direccion.trim(),
      datos.latitud,
      datos.longitud,
      orden,
    );
  }

  /** Reconstruye una parada desde persistencia, sin revalidar reglas de creación. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    nombre: string;
    direccion: string;
    latitud: number;
    longitud: number;
    orden: number;
  }): Parada {
    return new Parada(
      datos.id,
      datos.companyId,
      datos.rutaId,
      datos.nombre,
      datos.direccion,
      datos.latitud,
      datos.longitud,
      datos.orden,
    );
  }

  get nombreParada(): string {
    return this.nombre;
  }

  get direccionParada(): string {
    return this.direccion;
  }

  get posicion(): { latitud: number; longitud: number } {
    return { latitud: this.latitud, longitud: this.longitud };
  }

  get ordenParada(): number {
    return this.orden;
  }

  /** Edita nombre, dirección y coordenadas de la parada (RF-08). */
  editar(datos: DatosParada): void {
    validarTexto(datos.nombre, 'El nombre de la parada es obligatorio');
    validarTexto(datos.direccion, 'La dirección de la parada es obligatoria');
    validarCoordenadas(datos.latitud, datos.longitud);
    this.nombre = datos.nombre.trim();
    this.direccion = datos.direccion.trim();
    this.latitud = datos.latitud;
    this.longitud = datos.longitud;
  }

  /** Cambia el orden de la parada dentro de su ruta. Debe ser entero ≥ 1. */
  reordenar(nuevoOrden: number): void {
    if (!Number.isInteger(nuevoOrden) || nuevoOrden < 1) {
      throw new ErrorDominioRuta('El orden de la parada debe ser entero ≥ 1');
    }
    this.orden = nuevoOrden;
  }
}

/** Valida que una latitud/longitud esté en rangos geográficos reales (RF-05). */
export function validarCoordenadas(latitud: number, longitud: number): void {
  if (
    !Number.isFinite(latitud) ||
    !Number.isFinite(longitud) ||
    latitud < -90 ||
    latitud > 90 ||
    longitud < -180 ||
    longitud > 180
  ) {
    throw new ErrorDominioRuta(
      'Las coordenadas de la parada no son válidas (latitud −90..90, longitud −180..180)',
    );
  }
}

function validarTexto(valor: string, mensaje: string): void {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new ErrorDominioRuta(mensaje);
  }
}
