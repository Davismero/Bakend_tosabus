import { Parada } from '../domain/parada.entity';
import { RouteRepository } from '../domain/route.repository';
import { Ruta } from '../domain/ruta.entity';
import { DatabasePort } from '../../companies/infrastructure/database';

interface FilaRuta {
  id: string;
  company_id: string;
  nombre: string;
  origen: string;
  destino: string;
  activa: boolean;
}

interface FilaParada {
  id: string;
  company_id: string;
  ruta_id: string;
  nombre: string;
  direccion: string;
  latitud: string;
  longitud: string;
  orden: number;
}

const COLUMNAS_RUTA = 'id, company_id, nombre, origen, destino, activa';
const COLUMNAS_PARADA =
  'id, company_id, ruta_id, nombre, direccion, latitud, longitud, "orden"';

function aParada(fila: FilaParada): Parada {
  return Parada.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    rutaId: fila.ruta_id,
    nombre: fila.nombre,
    direccion: fila.direccion,
    latitud: Number(fila.latitud),
    longitud: Number(fila.longitud),
    orden: fila.orden,
  });
}

/**
 * Adaptador de salida PostgreSQL del repositorio de rutas (T-06).
 * Todas las consultas usan `conContexto` del DatabasePort de T-03, que fija
 * `app.company_id` desde el JWT y activa RLS (RF-40). Además se filtra
 * explícitamente por company_id como defensa en profundidad.
 */
export class PostgresRouteRepository implements RouteRepository {
  constructor(private readonly base: DatabasePort) {}

  async listarActivas(companyId: string): Promise<Ruta[]> {
    const filas = await this.base.conContexto<FilaRuta>(
      companyId,
      `SELECT ${COLUMNAS_RUTA} FROM rutas
        WHERE company_id = $1 AND activa = true
        ORDER BY nombre`,
      [companyId],
    );
    const rutas = await Promise.all(
      filas.map(async (fila) =>
        Ruta.restaurar({
          id: fila.id,
          companyId: fila.company_id,
          nombre: fila.nombre,
          origen: fila.origen,
          destino: fila.destino,
          activa: fila.activa,
          paradas: await this.listarParadas(companyId, fila.id),
        }),
      ),
    );
    return rutas;
  }

  async buscarPorId(companyId: string, id: string): Promise<Ruta | null> {
    const filas = await this.base.conContexto<FilaRuta>(
      companyId,
      `SELECT ${COLUMNAS_RUTA} FROM rutas WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    if (filas.length === 0) {
      return null;
    }
    const fila = filas[0];
    return Ruta.restaurar({
      id: fila.id,
      companyId: fila.company_id,
      nombre: fila.nombre,
      origen: fila.origen,
      destino: fila.destino,
      activa: fila.activa,
      paradas: await this.listarParadas(companyId, fila.id),
    });
  }

  async guardar(ruta: Ruta): Promise<Ruta> {
    const filas = await this.base.conContexto<FilaRuta>(
      ruta.companyId,
      `INSERT INTO rutas (id, company_id, nombre, origen, destino, activa)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${COLUMNAS_RUTA}`,
      [
        ruta.id,
        ruta.companyId,
        ruta.nombreRuta,
        ruta.origenRuta,
        ruta.destinoRuta,
        ruta.estaActiva,
      ],
    );
    return this.aRuta(filas[0], await this.listarParadas(ruta.companyId, ruta.id));
  }

  async actualizar(ruta: Ruta): Promise<Ruta | null> {
    const filas = await this.base.conContexto<FilaRuta>(
      ruta.companyId,
      `UPDATE rutas SET nombre = $2, origen = $3, destino = $4
        WHERE company_id = $1 AND id = $5
        RETURNING ${COLUMNAS_RUTA}`,
      [
        ruta.companyId,
        ruta.nombreRuta,
        ruta.origenRuta,
        ruta.destinoRuta,
        ruta.id,
      ],
    );
    if (filas.length === 0) {
      return null;
    }
    return this.aRuta(filas[0], await this.listarParadas(ruta.companyId, ruta.id));
  }

  async desactivar(companyId: string, id: string): Promise<Ruta | null> {
    const filas = await this.base.conContexto<FilaRuta>(
      companyId,
      `UPDATE rutas SET activa = false
        WHERE company_id = $1 AND id = $2
        RETURNING ${COLUMNAS_RUTA}`,
      [companyId, id],
    );
    if (filas.length === 0) {
      return null;
    }
    return this.aRuta(filas[0], await this.listarParadas(companyId, id));
  }

  async listarParadas(companyId: string, rutaId: string): Promise<Parada[]> {
    const filas = await this.base.conContexto<FilaParada>(
      companyId,
      `SELECT ${COLUMNAS_PARADA} FROM paradas
        WHERE company_id = $1 AND ruta_id = $2
        ORDER BY "orden"`,
      [companyId, rutaId],
    );
    return filas.map(aParada);
  }

  async guardarParada(parada: Parada): Promise<Parada> {
    const filas = await this.base.conContexto<FilaParada>(
      parada.companyId,
      `INSERT INTO paradas
         (id, company_id, ruta_id, nombre, direccion, latitud, longitud, "orden")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${COLUMNAS_PARADA}`,
      [
        parada.id,
        parada.companyId,
        parada.rutaId,
        parada.nombreParada,
        parada.direccionParada,
        parada.posicion.latitud,
        parada.posicion.longitud,
        parada.ordenParada,
      ],
    );
    return aParada(filas[0]);
  }

  async actualizarParada(parada: Parada): Promise<Parada | null> {
    const filas = await this.base.conContexto<FilaParada>(
      parada.companyId,
      `UPDATE paradas
          SET nombre = $2, direccion = $3, latitud = $4, longitud = $5
        WHERE company_id = $1 AND id = $6
        RETURNING ${COLUMNAS_PARADA}`,
      [
        parada.companyId,
        parada.nombreParada,
        parada.direccionParada,
        parada.posicion.latitud,
        parada.posicion.longitud,
        parada.id,
      ],
    );
    return filas.length > 0 ? aParada(filas[0]) : null;
  }

  async eliminarParada(companyId: string, paradaId: string): Promise<void> {
    await this.base.conContexto(
      companyId,
      `DELETE FROM paradas WHERE company_id = $1 AND id = $2`,
      [companyId, paradaId],
    );
  }

  async reordenarParadas(
    companyId: string,
    rutaId: string,
    idsEnOrden: string[],
  ): Promise<void> {
    // En dos fases para no violar la restricción única (ruta_id, orden):
    // primero se desplazan los órdenes con un offset grande (sigue siendo
    // positivo, respeta el CHECK) y luego se asignan los valores finales 1..n.
    await this.base.conContexto(
      companyId,
      `UPDATE paradas SET "orden" = "orden" + 1000000
        WHERE company_id = $1 AND ruta_id = $2`,
      [companyId, rutaId],
    );
    for (let indice = 0; indice < idsEnOrden.length; indice += 1) {
      await this.base.conContexto(
        companyId,
        `UPDATE paradas SET "orden" = $3
          WHERE company_id = $1 AND ruta_id = $2 AND id = $4`,
        [companyId, rutaId, indice + 1, idsEnOrden[indice]],
      );
    }
  }

  private aRuta(fila: FilaRuta, paradas: Parada[]): Ruta {
    return Ruta.restaurar({
      id: fila.id,
      companyId: fila.company_id,
      nombre: fila.nombre,
      origen: fila.origen,
      destino: fila.destino,
      activa: fila.activa,
      paradas,
    });
  }
}
