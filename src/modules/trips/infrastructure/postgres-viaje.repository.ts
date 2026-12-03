import { DatabasePort } from '../../companies/infrastructure/database';

import { Viaje } from '../domain/viaje.entity';
import { ViajeRepository } from '../domain/viaje.repository';

interface FilaViaje {
  id: string;
  company_id: string;
  ruta_id: string;
  bus_id: string;
  conductor_id: string;
  fecha_hora_salida: Date | string;
  fecha_hora_llegada: Date | string;
  precio: number;
  moneda: string;
  estado: string;
}

const COLUMNAS_VIAJE =
  'id, company_id, ruta_id, bus_id, conductor_id, fecha_hora_salida, fecha_hora_llegada, precio, moneda, estado';

function aViaje(fila: FilaViaje): Viaje {
  return Viaje.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    rutaId: fila.ruta_id,
    busId: fila.bus_id,
    conductorId: fila.conductor_id,
    fechaHoraSalida:
      fila.fecha_hora_salida instanceof Date
        ? fila.fecha_hora_salida
        : new Date(fila.fecha_hora_salida),
    fechaHoraLlegada:
      fila.fecha_hora_llegada instanceof Date
        ? fila.fecha_hora_llegada
        : new Date(fila.fecha_hora_llegada),
    precio: fila.precio,
    moneda: fila.moneda,
    estado: fila.estado as 'programado' | 'en_curso' | 'completado' | 'cancelado',
  });
}

function esViolacionUnica(error: unknown, restriccion: string): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const pgError = error as { code?: string; constraint?: string };
  return (
    pgError.code === '23505' &&
    (!pgError.constraint || pgError.constraint === restriccion)
  );
}

/**
 * Adaptador de salida PostgreSQL del repositorio de viajes (T-12, RF-34).
 * Usa `DatabasePort.conContexto` de T-03 para fijar `app.company_id` y RLS,
 * además del filtro explícito por `company_id` (RF-40).
 */
export class PostgresViajeRepository implements ViajeRepository {
  constructor(private readonly base: DatabasePort) {}

  async listar(companyId: string, soloActivos = false): Promise<Viaje[]> {
    const filtroEstado = soloActivos
      ? " AND estado IN ('programado', 'en_curso')"
      : '';
    const filas = await this.base.conContexto<FilaViaje>(
      companyId,
      `SELECT ${COLUMNAS_VIAJE}
         FROM viajes
        WHERE company_id = $1${filtroEstado}
         ORDER BY fecha_hora_salida ASC`,
      [companyId],
    );
    return filas.map(aViaje);
  }

  async buscarPorId(companyId: string, id: string): Promise<Viaje | null> {
    const filas = await this.base.conContexto<FilaViaje>(
      companyId,
      `SELECT ${COLUMNAS_VIAJE}
         FROM viajes
        WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    return filas.length > 0 ? aViaje(filas[0]) : null;
  }

  async existeCruceBus(
    companyId: string,
    busId: string,
    fechaHoraSalida: Date,
    fechaHoraLlegada: Date,
    excluirViajeId?: string,
  ): Promise<boolean> {
    const sql = excluirViajeId
      ? `SELECT EXISTS (
           SELECT 1 FROM viajes
            WHERE company_id = $1 AND bus_id = $2
              AND fecha_hora_salida < $4 AND fecha_hora_llegada > $5
              AND id <> $6
         ) AS existe`
      : `SELECT EXISTS (
           SELECT 1 FROM viajes
            WHERE company_id = $1 AND bus_id = $2
              AND fecha_hora_salida < $4 AND fecha_hora_llegada > $5
         ) AS existe`;
    const parametros = excluirViajeId
      ? [
          companyId,
          busId,
          fechaHoraSalida.toISOString(),
          fechaHoraLlegada.toISOString(),
          excluirViajeId,
        ]
      : [
          companyId,
          busId,
          fechaHoraSalida.toISOString(),
          fechaHoraLlegada.toISOString(),
        ];
    const filas = await this.base.conContexto<{ existe: boolean }>(
      companyId,
      sql,
      parametros,
    );
    return filas[0]?.existe === true;
  }

  async existeCruceConductor(
    companyId: string,
    conductorId: string,
    fechaHoraSalida: Date,
    fechaHoraLlegada: Date,
    excluirViajeId?: string,
  ): Promise<boolean> {
    const sql = excluirViajeId
      ? `SELECT EXISTS (
           SELECT 1 FROM viajes
            WHERE company_id = $1 AND conductor_id = $2
              AND fecha_hora_salida < $4 AND fecha_hora_llegada > $5
              AND id <> $6
         ) AS existe`
      : `SELECT EXISTS (
           SELECT 1 FROM viajes
            WHERE company_id = $1 AND conductor_id = $2
              AND fecha_hora_salida < $4 AND fecha_hora_llegada > $5
         ) AS existe`;
    const parametros = excluirViajeId
      ? [
          companyId,
          conductorId,
          fechaHoraSalida.toISOString(),
          fechaHoraLlegada.toISOString(),
          excluirViajeId,
        ]
      : [
          companyId,
          conductorId,
          fechaHoraSalida.toISOString(),
          fechaHoraLlegada.toISOString(),
        ];
    const filas = await this.base.conContexto<{ existe: boolean }>(
      companyId,
      sql,
      parametros,
    );
    return filas[0]?.existe === true;
  }

  async guardar(viaje: Viaje): Promise<Viaje> {
    try {
      const filas = await this.base.conContexto<FilaViaje>(
        viaje.companyId,
        `INSERT INTO viajes
           (id, company_id, ruta_id, bus_id, conductor_id, fecha_hora_salida, fecha_hora_llegada, precio, moneda, estado)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING ${COLUMNAS_VIAJE}`,
        [
          viaje.id,
          viaje.companyId,
          viaje.idRuta,
          viaje.idBus,
          viaje.idConductor,
          viaje.horaSalida.toISOString(),
          viaje.horaLlegada.toISOString(),
          viaje.valorPrecio,
          viaje.tipoMoneda,
          viaje.estadoViaje,
        ],
      );
      return aViaje(filas[0]);
    } catch (error) {
      if (esViolacionUnica(error, 'viajes_company_id_ruta_id_fecha_salida_idx')) {
        throw new Error('Ya existe un viaje para esa ruta y fecha');
      }
      throw error;
    }
  }

  async actualizar(viaje: Viaje): Promise<Viaje | null> {
    try {
      const filas = await this.base.conContexto<FilaViaje>(
        viaje.companyId,
        `UPDATE viajes
            SET ruta_id = $3,
                bus_id = $4,
                conductor_id = $5,
                fecha_hora_salida = $6,
                fecha_hora_llegada = $7,
                precio = $8,
                moneda = $9,
                estado = $10,
                updated_at = now()
          WHERE company_id = $1 AND id = $2
          RETURNING ${COLUMNAS_VIAJE}`,
        [
          viaje.companyId,
          viaje.id,
          viaje.idRuta,
          viaje.idBus,
          viaje.idConductor,
          viaje.horaSalida.toISOString(),
          viaje.horaLlegada.toISOString(),
          viaje.valorPrecio,
          viaje.tipoMoneda,
          viaje.estadoViaje,
        ],
      );
      return filas.length > 0 ? aViaje(filas[0]) : null;
    } catch (error) {
      if (esViolacionUnica(error, 'viajes_company_id_ruta_id_fecha_salida_idx')) {
        throw new Error('Ya existe un viaje para esa ruta y fecha');
      }
      throw error;
    }
  }
}
