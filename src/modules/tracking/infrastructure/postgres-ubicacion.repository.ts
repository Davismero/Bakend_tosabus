import { DatabasePort } from '../../companies/infrastructure/database';
import { Ubicacion } from '../domain/ubicacion.entity';
import { UbicacionRepository } from '../domain/ubicacion.repository';

interface FilaUbicacion {
  id: string;
  company_id: string;
  viaje_id: string;
  conductor_id: string;
  latitud: number | string;
  longitud: number | string;
  velocidad_kmh: number | string | null;
  consentimiento_otorgado: boolean;
  registrado_en: Date | string;
}

const COLUMNAS =
  'id, company_id, viaje_id, conductor_id, latitud, longitud, velocidad_kmh, consentimiento_otorgado, registrado_en';

function aUbicacion(fila: FilaUbicacion): Ubicacion {
  return Ubicacion.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    viajeId: fila.viaje_id,
    conductorId: fila.conductor_id,
    latitud: Number(fila.latitud),
    longitud: Number(fila.longitud),
    velocidadKmh:
      fila.velocidad_kmh !== null && fila.velocidad_kmh !== undefined
        ? Number(fila.velocidad_kmh)
        : undefined,
    consentimientoOtorgado: fila.consentimiento_otorgado,
    registradoEn:
      fila.registrado_en instanceof Date
        ? fila.registrado_en
        : new Date(fila.registrado_en),
  });
}

/**
 * Adaptador de salida PostgreSQL para ubicaciones GPS (T-23, RF-24, RF-40).
 */
export class PostgresUbicacionRepository implements UbicacionRepository {
  constructor(private readonly base: DatabasePort) {}

  async registrar(ubicacion: Ubicacion): Promise<Ubicacion> {
    const filas = await this.base.conContexto<FilaUbicacion>(
      ubicacion.companyId,
      `INSERT INTO ubicaciones_viaje (
         id, company_id, viaje_id, conductor_id,
         latitud, longitud, velocidad_kmh, consentimiento_otorgado, registrado_en
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING ${COLUMNAS}`,
      [
        ubicacion.id,
        ubicacion.companyId,
        ubicacion.viajeId,
        ubicacion.conductorId,
        ubicacion.latitud,
        ubicacion.longitud,
        ubicacion.velocidadKmh ?? null,
        ubicacion.consentimientoOtorgado,
        ubicacion.registradoEn,
      ],
    );
    return aUbicacion(filas[0]);
  }

  async obtenerUltimaPorViaje(
    companyId: string,
    viajeId: string,
  ): Promise<Ubicacion | null> {
    const filas = await this.base.conContexto<FilaUbicacion>(
      companyId,
      `SELECT ${COLUMNAS}
         FROM ubicaciones_viaje
        WHERE company_id = $1 AND viaje_id = $2
        ORDER BY registrado_en DESC
        LIMIT 1`,
      [companyId, viajeId],
    );
    return filas.length > 0 ? aUbicacion(filas[0]) : null;
  }
}
