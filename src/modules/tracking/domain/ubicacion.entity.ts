export class ErrorDominioUbicacion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioUbicacion';
  }
}

function validarId(valor: string, nombre: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new ErrorDominioUbicacion(`El ${nombre} es obligatorio`);
  }
  return valor.trim();
}

function validarLatitud(latitud: number): number {
  if (
    typeof latitud !== 'number' ||
    !Number.isFinite(latitud) ||
    latitud < -90 ||
    latitud > 90
  ) {
    throw new ErrorDominioUbicacion(
      'La latitud debe estar entre -90 y 90 grados',
    );
  }
  return latitud;
}

function validarLongitud(longitud: number): number {
  if (
    typeof longitud !== 'number' ||
    !Number.isFinite(longitud) ||
    longitud < -180 ||
    longitud > 180
  ) {
    throw new ErrorDominioUbicacion(
      'La longitud debe estar entre -180 y 180 grados',
    );
  }
  return longitud;
}

function validarVelocidad(velocidadKmh?: number): number | undefined {
  if (velocidadKmh === undefined) {
    return undefined;
  }
  if (
    typeof velocidadKmh !== 'number' ||
    !Number.isFinite(velocidadKmh) ||
    velocidadKmh < 0
  ) {
    throw new ErrorDominioUbicacion(
      'La velocidad debe ser un número mayor o igual a 0',
    );
  }
  return velocidadKmh;
}

/**
 * Entidad Ubicacion GPS de un viaje en curso (T-23, RF-24, RF-28, RNF-05).
 * Reglas puras sin dependencias externas (§8 de AGENTS.md).
 */
export class Ubicacion {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly viajeId: string,
    readonly conductorId: string,
    readonly latitud: number,
    readonly longitud: number,
    readonly consentimientoOtorgado: boolean,
    readonly registradoEn: Date,
    readonly velocidadKmh?: number,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    conductorId: string;
    latitud: number;
    longitud: number;
    consentimientoOtorgado: boolean;
    velocidadKmh?: number;
    registradoEn?: Date;
  }): Ubicacion {
    if (datos.consentimientoOtorgado !== true) {
      throw new ErrorDominioUbicacion(
        'Se requiere consentimiento explícito del conductor para compartir ubicación (RF-28)',
      );
    }

    return new Ubicacion(
      validarId(datos.id, 'ID de ubicación'),
      validarId(datos.companyId, 'ID de compañía'),
      validarId(datos.viajeId, 'ID de viaje'),
      validarId(datos.conductorId, 'ID de conductor'),
      validarLatitud(datos.latitud),
      validarLongitud(datos.longitud),
      true,
      datos.registradoEn ?? new Date(),
      validarVelocidad(datos.velocidadKmh),
    );
  }

  static restaurar(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    conductorId: string;
    latitud: number;
    longitud: number;
    consentimientoOtorgado: boolean;
    registradoEn: Date;
    velocidadKmh?: number;
  }): Ubicacion {
    return new Ubicacion(
      datos.id,
      datos.companyId,
      datos.viajeId,
      datos.conductorId,
      datos.latitud,
      datos.longitud,
      datos.consentimientoOtorgado,
      datos.registradoEn,
      datos.velocidadKmh,
    );
  }
}
