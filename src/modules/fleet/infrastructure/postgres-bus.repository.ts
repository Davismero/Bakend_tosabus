import { DatabasePort } from '../../companies/infrastructure/database';
import { PlacaBusDuplicada } from '../application/errores-aplicacion';
import { Bus, EstadoBus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';

interface FilaBus {
  id: string;
  company_id: string;
  placa: string;
  capacidad: number;
  estado: EstadoBus;
}

const COLUMNAS_BUS = 'id, company_id, placa, capacidad, estado';

function aBus(fila: FilaBus): Bus {
  return Bus.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    placa: fila.placa,
    capacidad: Number(fila.capacidad),
    estado: fila.estado,
  });
}

function esViolacionUnicaPlaca(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const pgError = error as { code?: string; constraint?: string };
  return (
    pgError.code === '23505' &&
    (!pgError.constraint || pgError.constraint === 'buses_compania_placa_unica')
  );
}

/**
 * Adaptador de salida PostgreSQL del repositorio de buses (T-10, RF-32).
 * Usa `DatabasePort.conContexto` de T-03 para fijar `app.company_id` y RLS,
 * además del filtro explícito por `company_id` (RF-40).
 */
export class PostgresBusRepository implements BusRepository {
  constructor(private readonly base: DatabasePort) {}

  async listar(companyId: string, soloActivos = false): Promise<Bus[]> {
    const filtroEstado = soloActivos ? " AND estado = 'activo'" : '';
    const filas = await this.base.conContexto<FilaBus>(
      companyId,
      `SELECT ${COLUMNAS_BUS}
         FROM buses
        WHERE company_id = $1${filtroEstado}
        ORDER BY placa ASC`,
      [companyId],
    );
    return filas.map(aBus);
  }

  async buscarPorId(companyId: string, id: string): Promise<Bus | null> {
    const filas = await this.base.conContexto<FilaBus>(
      companyId,
      `SELECT ${COLUMNAS_BUS}
         FROM buses
        WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    return filas.length > 0 ? aBus(filas[0]) : null;
  }

  async existePlaca(
    companyId: string,
    placaNormalizada: string,
    excluirId?: string,
  ): Promise<boolean> {
    const sql = excluirId
      ? `SELECT EXISTS (
           SELECT 1 FROM buses
            WHERE company_id = $1 AND upper(placa) = upper($2) AND id <> $3
         ) AS existe`
      : `SELECT EXISTS (
           SELECT 1 FROM buses
            WHERE company_id = $1 AND upper(placa) = upper($2)
         ) AS existe`;
    const parametros = excluirId
      ? [companyId, placaNormalizada, excluirId]
      : [companyId, placaNormalizada];
    const filas = await this.base.conContexto<{ existe: boolean }>(
      companyId,
      sql,
      parametros,
    );
    return filas[0]?.existe === true;
  }

  async guardar(bus: Bus): Promise<Bus> {
    try {
      const filas = await this.base.conContexto<FilaBus>(
        bus.companyId,
        `INSERT INTO buses (id, company_id, placa, capacidad, estado)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${COLUMNAS_BUS}`,
        [
          bus.id,
          bus.companyId,
          bus.placaBus,
          bus.capacidadAsientos,
          bus.estadoActual,
        ],
      );
      return aBus(filas[0]);
    } catch (error) {
      if (esViolacionUnicaPlaca(error)) {
        throw new PlacaBusDuplicada();
      }
      throw error;
    }
  }

  async actualizar(bus: Bus): Promise<Bus | null> {
    try {
      const filas = await this.base.conContexto<FilaBus>(
        bus.companyId,
        `UPDATE buses
            SET placa = $3,
                capacidad = $4,
                estado = $5,
                updated_at = now()
          WHERE company_id = $1 AND id = $2
          RETURNING ${COLUMNAS_BUS}`,
        [
          bus.companyId,
          bus.id,
          bus.placaBus,
          bus.capacidadAsientos,
          bus.estadoActual,
        ],
      );
      return filas.length > 0 ? aBus(filas[0]) : null;
    } catch (error) {
      if (esViolacionUnicaPlaca(error)) {
        throw new PlacaBusDuplicada();
      }
      throw error;
    }
  }
}
