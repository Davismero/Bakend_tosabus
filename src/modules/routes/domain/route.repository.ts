import { Parada } from './parada.entity';
import { Ruta } from './ruta.entity';

/**
 * Puerto de salida del módulo routes (arquitectura hexagonal, §8).
 * Todas las operaciones llevan el companyId del token del servidor (RF-40).
 * La infraestructura además aplica RLS en PostgreSQL como refuerzo.
 */
export interface RouteRepository {
  /** Lista las rutas activas de la compañía con sus paradas ordenadas (RF-05). */
  listarActivas(companyId: string): Promise<Ruta[]>;

  /** Busca una ruta por id dentro de la compañía, con sus paradas ordenadas. */
  buscarPorId(companyId: string, id: string): Promise<Ruta | null>;

  /** Guarda una ruta nueva. */
  guardar(ruta: Ruta): Promise<Ruta>;

  /** Actualiza nombre, origen y destino de una ruta existente. */
  actualizar(ruta: Ruta): Promise<Ruta | null>;

  /** Desactiva una ruta (RF-08). */
  desactivar(companyId: string, id: string): Promise<Ruta | null>;

  /** Devuelve las paradas de una ruta ordenadas por `orden` (RF-05). */
  listarParadas(companyId: string, rutaId: string): Promise<Parada[]>;

  /** Da de alta una parada (RF-08). */
  guardarParada(parada: Parada): Promise<Parada>;

  /** Edita el nombre, dirección y coordenadas de una parada (RF-08). */
  actualizarParada(parada: Parada): Promise<Parada | null>;

  /** Elimina una parada de una ruta (RF-08). */
  eliminarParada(companyId: string, paradaId: string): Promise<void>;

  /** Reemplaza los órdenes de las paradas por el listado recibido (RF-08). */
  reordenarParadas(companyId: string, rutaId: string, idsEnOrden: string[]): Promise<void>;
}
