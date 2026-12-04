import { ErrorDominioHorario, ErrorDominioTarifa } from './errores-dominio';

/**
 * Utilidades puras de vigencia para horarios y tarifas.
 * Las fechas se manejan como `Date` en el dominio; la infraestructura convierte
 * desde `date`/`timestamptz` de PostgreSQL (§8 de AGENTS.md: sin ORM en dominio).
 */

/** Parsea una fecha `YYYY-MM-DD` en UTC, o devuelve null si no es válida. */
export function fechaDesdeTexto(valor: string | Date | null | undefined): Date | null {
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? null : new Date(valor.getTime());
  }
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor.trim())) {
    return null;
  }
  const fecha = new Date(`${valor.trim()}T00:00:00.000Z`);
  return Number.isNaN(fecha.getTime()) ||
    fecha.toISOString().slice(0, 10) !== valor.trim()
    ? null
    : fecha;
}

/** Parsea una fecha obligatoria; lanza si el texto no es `YYYY-MM-DD`. */
export function fechaObligatoria(
  valor: string | Date,
  mensaje: string,
  TipoError: new (mensaje: string) => Error = ErrorDominioHorario,
): Date {
  const fecha = fechaDesdeTexto(valor);
  if (!fecha) {
    throw new TipoError(mensaje);
  }
  return fecha;
}

/** Valida que `desde <= hasta` y devuelve copias. Mensaje configurable. */
export function validarVigencia(
  desde: Date | null,
  hasta: Date | null,
  mensajeError: string,
  TipoError: new (mensaje: string) => Error = ErrorDominioTarifa,
): { desde: Date | null; hasta: Date | null } {
  if (desde && hasta && desde.getTime() > hasta.getTime()) {
    throw new TipoError(mensajeError);
  }
  return {
    desde: desde ? new Date(desde.getTime()) : null,
    hasta: hasta ? new Date(hasta.getTime()) : null,
  };
}

/** `fecha` cae dentro del rango inclusivo [desde, hasta]. */
export function vigenteEn(
  fecha: Date,
  desde: Date | null,
  hasta: Date | null,
): boolean {
  const dia = new Date(
    Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()),
  ).getTime();
  if (desde && dia < Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate())) {
    return false;
  }
  if (hasta && dia > Date.UTC(hasta.getUTCFullYear(), hasta.getUTCMonth(), hasta.getUTCDate())) {
    return false;
  }
  return true;
}

/** Valida formato `HH:mm` (24 horas) y devuelve la hora normalizada. */
export function validarHoraSalida(valor: string): string {
  if (typeof valor !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(valor.trim())) {
    throw new ErrorDominioHorario(
      'La hora de salida debe tener el formato HH:mm (00:00 a 23:59)',
    );
  }
  return valor.trim();
}

/**
 * Días de la semana: 1 = domingo ... 7 = sábado (convención PostgreSQL).
 * Devuelve la lista ordenada sin duplicados.
 */
export function validarDiasSemana(valor: number[]): number[] {
  if (!Array.isArray(valor) || valor.length === 0) {
    throw new ErrorDominioHorario('Debe indicar al menos un día de la semana');
  }
  if (
    valor.some(
      (dia) => !Number.isInteger(dia) || dia < 1 || dia > 7,
    )
  ) {
    throw new ErrorDominioHorario(
      'Los días de la semana deben ser enteros entre 1 (domingo) y 7 (sábado)',
    );
  }
  return [...new Set(valor)].sort((a, b) => a - b);
}
