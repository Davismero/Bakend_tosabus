import { ErrorDominioTarifa } from './errores-dominio';
import { validarVigencia, vigenteEn } from './vigencia';

/** Datos editables de una tarifa por tramo (RF-09). */
export interface DatosTarifa {
  precio: number;
  moneda: string;
  vigenteDesde: Date | null;
  vigenteHasta: Date | null;
  /** Ids de las paradas de la ruta en orden de recorrido (sentido de la ruta). */
  idsParadasEnOrden: string[];
}

/**
 * Entidad Tarifa del dominio TosaBus (RF-07, RF-09).
 * Reglas puras: precio positivo, origen y destino distintos y en el mismo
 * sentido que la ruta, vigencia coherente. Sin NestJS, ORM ni SDKs externos.
 *
 * RF-09: un cambio de tarifa se modela como una tarifa nueva con fecha de
 * vigencia; la anterior se desactiva. Así las reservas antiguas, que consultan
 * por fecha, siguen resolviendo el precio que tenían cuando se hicieron.
 */
export class Tarifa {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly rutaId: string,
    readonly paradaOrigenId: string,
    readonly paradaDestinoId: string,
    private precio: number,
    private moneda: string,
    private activa: boolean,
    private vigenteDesde: Date | null,
    private vigenteHasta: Date | null,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    paradaOrigenId: string;
    paradaDestinoId: string;
    precio: number;
    moneda?: string;
    vigenteDesde?: Date | null;
    vigenteHasta?: Date | null;
    idsParadasEnOrden: string[];
  }): Tarifa {
    validarTramo(
      datos.paradaOrigenId,
      datos.paradaDestinoId,
      datos.idsParadasEnOrden,
    );
    const vigencia = validarVigencia(
      datos.vigenteDesde ?? null,
      datos.vigenteHasta ?? null,
      'La fecha de inicio de vigencia no puede ser posterior a la de fin',
    );
    return new Tarifa(
      datos.id,
      datos.companyId,
      datos.rutaId,
      datos.paradaOrigenId,
      datos.paradaDestinoId,
      validarPrecio(datos.precio),
      validarMoneda(datos.moneda ?? 'USD'),
      true,
      vigencia.desde,
      vigencia.hasta,
    );
  }

  /** Reconstruye una tarifa desde persistencia, sin revalidar reglas de alta. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    paradaOrigenId: string;
    paradaDestinoId: string;
    precio: number;
    moneda: string;
    activa: boolean;
    vigenteDesde: Date | null;
    vigenteHasta: Date | null;
  }): Tarifa {
    return new Tarifa(
      datos.id,
      datos.companyId,
      datos.rutaId,
      datos.paradaOrigenId,
      datos.paradaDestinoId,
      datos.precio,
      datos.moneda,
      datos.activa,
      datos.vigenteDesde,
      datos.vigenteHasta,
    );
  }

  get valor(): number {
    return this.precio;
  }

  get divisa(): string {
    return this.moneda;
  }

  get estaActiva(): boolean {
    return this.activa;
  }

  get inicioVigencia(): Date | null {
    return this.vigenteDesde ? new Date(this.vigenteDesde.getTime()) : null;
  }

  get finVigencia(): Date | null {
    return this.vigenteHasta ? new Date(this.vigenteHasta.getTime()) : null;
  }

  /** Edita precio, moneda y vigencia (RF-09). El tramo es inmutable. */
  editar(datos: DatosTarifa): void {
    validarTramo(
      this.paradaOrigenId,
      this.paradaDestinoId,
      datos.idsParadasEnOrden,
    );
    const vigencia = validarVigencia(
      datos.vigenteDesde,
      datos.vigenteHasta,
      'La fecha de inicio de vigencia no puede ser posterior a la de fin',
    );
    this.precio = validarPrecio(datos.precio);
    this.moneda = validarMoneda(datos.moneda);
    this.vigenteDesde = vigencia.desde;
    this.vigenteHasta = vigencia.hasta;
  }

  /** Desactiva la tarifa: deja de ofrecerse a nuevos pasajeros (RF-09). */
  desactivar(): void {
    this.activa = false;
  }

  /** Activa y vigente en la fecha indicada (RF-07). */
  aplicaEn(fecha: Date): boolean {
    return this.activa && vigenteEn(fecha, this.vigenteDesde, this.vigenteHasta);
  }
}

function validarPrecio(valor: number): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) {
    throw new ErrorDominioTarifa('El precio de la tarifa debe ser mayor a cero');
  }
  return Math.round(valor * 100) / 100;
}

function validarMoneda(valor: string): string {
  if (typeof valor !== 'string' || !/^[A-Z]{3}$/.test(valor.trim())) {
    throw new ErrorDominioTarifa('La moneda debe ser un código de tres letras (por ejemplo USD)');
  }
  return valor.trim().toUpperCase();
}

/** Origen y destino distintos, ambos de la ruta y en su sentido (RF-07). */
function validarTramo(
  origenId: string,
  destinoId: string,
  idsParadasEnOrden: string[],
): void {
  if (origenId === destinoId) {
    throw new ErrorDominioTarifa('La parada de origen y de destino deben ser distintas');
  }
  const indiceOrigen = idsParadasEnOrden.indexOf(origenId);
  const indiceDestino = idsParadasEnOrden.indexOf(destinoId);
  if (indiceOrigen === -1 || indiceDestino === -1) {
    throw new ErrorDominioTarifa('Las paradas del tramo deben pertenecer a la ruta');
  }
  if (indiceOrigen >= indiceDestino) {
    throw new ErrorDominioTarifa(
      'El destino debe ir después del origen en el sentido de la ruta',
    );
  }
}
