import { ErrorDominioRuta } from './errores-dominio';
import { Parada, validarCoordenadas } from './parada.entity';

/** Datos para crear o editar los atributos de una ruta (RF-08). */
export interface DatosRuta {
  nombre: string;
  origen: string;
  destino: string;
}

/**
 * Entidad Ruta (raíz del agregado Ruta + Paradas).
 * Mantiene las paradas ordenadas empezando en 1, sin duplicados de orden.
 * Reglas puras: sin NestJS, ORM ni SDKs externos (§8 de AGENTS.md).
 */
export class Ruta {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    private nombre: string,
    private origen: string,
    private destino: string,
    private activa: boolean,
    private paradas: Parada[],
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    nombre: string;
    origen: string;
    destino: string;
  }): Ruta {
    return new Ruta(
      datos.id,
      datos.companyId,
      textoObligatorio(datos.nombre, 'El nombre de la ruta es obligatorio'),
      textoObligatorio(datos.origen, 'El origen de la ruta es obligatorio'),
      textoObligatorio(datos.destino, 'El destino de la ruta es obligatorio'),
      true,
      [],
    );
  }

  /** Reconstruye una ruta con sus paradas ya ordenadas desde persistencia. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    nombre: string;
    origen: string;
    destino: string;
    activa: boolean;
    paradas: Parada[];
  }): Ruta {
    return new Ruta(
      datos.id,
      datos.companyId,
      datos.nombre,
      datos.origen,
      datos.destino,
      datos.activa,
      [...datos.paradas].sort((a, b) => a.ordenParada - b.ordenParada),
    );
  }

  get nombreRuta(): string {
    return this.nombre;
  }

  get origenRuta(): string {
    return this.origen;
  }

  get destinoRuta(): string {
    return this.destino;
  }

  get estaActiva(): boolean {
    return this.activa;
  }

  /** Copia de las paradas en orden ascendente (RF-05). */
  get paradasOrdenadas(): Parada[] {
    return [...this.paradas].sort((a, b) => a.ordenParada - b.ordenParada);
  }

  /** Edita nombre, origen y destino (RF-08). */
  editar(datos: DatosRuta): void {
    this.nombre = textoObligatorio(
      datos.nombre,
      'El nombre de la ruta es obligatorio',
    );
    this.origen = textoObligatorio(
      datos.origen,
      'El origen de la ruta es obligatorio',
    );
    this.destino = textoObligatorio(
      datos.destino,
      'El destino de la ruta es obligatorio',
    );
  }

  /** Activa o desactiva la ruta. Las rutas inactivas no se listan (RF-05). */
  cambiarActiva(activa: boolean): void {
    this.activa = activa;
  }

  /**
   * Añade una parada al final, asignándole el siguiente orden (empezando en 1).
   * El companyId y el rutaId se toman de la propia ruta, nunca del cliente.
   */
  anadirParada(datos: {
    id: string;
    nombre: string;
    direccion: string;
    latitud: number;
    longitud: number;
  }): Parada {
    validarCoordenadas(datos.latitud, datos.longitud);
    const parada = Parada.crear({
      ...datos,
      companyId: this.companyId,
      rutaId: this.id,
      orden: this.paradas.length + 1,
    });
    this.paradas.push(parada);
    return parada;
  }

  /** Quita una parada y compacta los órdenes para seguir empezando en 1. */
  quitarParada(paradaId: string): void {
    const indice = this.paradas.findIndex((p) => p.id === paradaId);
    if (indice === -1) {
      throw new ErrorDominioRuta('La parada no pertenece a esta ruta');
    }
    this.paradas.splice(indice, 1);
    this.compactarOrdenes();
  }

  /**
   * Reordena las paradas según la lista de ids recibida.
   * Exige todos los ids de la ruta, sin duplicados: evita órdenes repetidos.
   */
  reordenarParadas(idsEnOrden: string[]): void {
    const idsActuales = new Set(this.paradas.map((p) => p.id));
    if (
      idsEnOrden.length !== idsActuales.size ||
      new Set(idsEnOrden).size !== idsEnOrden.length ||
      idsEnOrden.some((id) => !idsActuales.has(id))
    ) {
      throw new ErrorDominioRuta(
        'El reordenamiento debe incluir cada parada una sola vez',
      );
    }
    const porId = new Map(this.paradas.map((p) => [p.id, p]));
    idsEnOrden.forEach((id, indice) => {
      const parada = porId.get(id);
      if (parada) {
        parada.reordenar(indice + 1);
      }
    });
    this.paradas = idsEnOrden.map((id) => porId.get(id) as Parada);
  }

  /** Busca una parada por id dentro de esta ruta. */
  obtenerParada(paradaId: string): Parada | undefined {
    return this.paradas.find((p) => p.id === paradaId);
  }

  private compactarOrdenes(): void {
    this.paradas = this.paradasOrdenadas;
    this.paradas.forEach((parada, indice) => parada.reordenar(indice + 1));
  }
}

function textoObligatorio(valor: string, mensaje: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new ErrorDominioRuta(mensaje);
  }
  return valor.trim();
}
