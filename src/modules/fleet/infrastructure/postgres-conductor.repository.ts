import { DatabasePort } from '../../companies/infrastructure/database';
import {
  BusConViajeCruzado,
  ConductorConViajeCruzado,
  LicenciaConductorDuplicada,
  ViajeYaAsignado,
} from '../application/errores-aplicacion';
import { AsignacionConductor } from '../domain/asignacion-conductor.entity';
import { Conductor } from '../domain/conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';

interface FilaConductor {
  id: string;
  company_id: string;
  usuario_id: string | null;
  nombre: string;
  licencia: string;
  telefono: string | null;
  activo: boolean;
  correo?: string | null;
}

interface FilaAsignacion {
  id: string;
  company_id: string;
  viaje_id: string;
  conductor_id: string;
  bus_id: string;
  fecha_hora_inicio: Date | string;
  fecha_hora_fin: Date | string;
}

const COLUMNAS_CONDUCTOR =
  'id, company_id, usuario_id, nombre, licencia, telefono, activo';
const COLUMNAS_ASIGNACION =
  'id, company_id, viaje_id, conductor_id, bus_id, fecha_hora_inicio, fecha_hora_fin';

function aConductor(fila: FilaConductor): Conductor {
  return Conductor.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    usuarioId: fila.usuario_id,
    nombre: fila.nombre,
    licencia: fila.licencia,
    telefono: fila.telefono,
    activo: fila.activo,
    correo: fila.correo ?? null,
  });
}

function aAsignacion(fila: FilaAsignacion): AsignacionConductor {
  return AsignacionConductor.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    viajeId: fila.viaje_id,
    conductorId: fila.conductor_id,
    busId: fila.bus_id,
    fechaHoraInicio:
      fila.fecha_hora_inicio instanceof Date
        ? fila.fecha_hora_inicio
        : new Date(fila.fecha_hora_inicio),
    fechaHoraFin:
      fila.fecha_hora_fin instanceof Date
        ? fila.fecha_hora_fin
        : new Date(fila.fecha_hora_fin),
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
 * Adaptador de salida PostgreSQL del repositorio de conductores y asignaciones (T-11, RF-33).
 * Usa `DatabasePort.conContexto` de T-03 para fijar `app.company_id` y RLS,
 * además del filtro explícito por `company_id` (RF-40).
 */
export class PostgresConductorRepository implements ConductorRepository {
  constructor(private readonly base: DatabasePort) {}

  async listar(companyId: string, soloActivos = false): Promise<Conductor[]> {
    const filtroActivo = soloActivos ? ' AND c.activo = true' : '';
    const filas = await this.base.conContexto<FilaConductor>(
      companyId,
      `SELECT c.id, c.company_id, c.usuario_id, c.nombre, c.licencia, c.telefono, c.activo, u.correo AS correo
         FROM conductores c
         LEFT JOIN usuarios u ON u.id = c.usuario_id
        WHERE c.company_id = $1${filtroActivo}
        ORDER BY c.nombre ASC`,
      [companyId],
    );
    return filas.map(aConductor);
  }

  async buscarPorId(companyId: string, id: string): Promise<Conductor | null> {
    const filas = await this.base.conContexto<FilaConductor>(
      companyId,
      `SELECT ${COLUMNAS_CONDUCTOR}
         FROM conductores
        WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    return filas.length > 0 ? aConductor(filas[0]) : null;
  }

  async existeLicencia(
    companyId: string,
    licenciaNormalizada: string,
    excluirId?: string,
  ): Promise<boolean> {
    const sql = excluirId
      ? `SELECT EXISTS (
           SELECT 1 FROM conductores
            WHERE company_id = $1 AND upper(licencia) = upper($2) AND id <> $3
         ) AS existe`
      : `SELECT EXISTS (
           SELECT 1 FROM conductores
            WHERE company_id = $1 AND upper(licencia) = upper($2)
         ) AS existe`;
    const parametros = excluirId
      ? [companyId, licenciaNormalizada, excluirId]
      : [companyId, licenciaNormalizada];
    const filas = await this.base.conContexto<{ existe: boolean }>(
      companyId,
      sql,
      parametros,
    );
    return filas[0]?.existe === true;
  }

  async guardar(conductor: Conductor): Promise<Conductor> {
    try {
      const filas = await this.base.conContexto<FilaConductor>(
        conductor.companyId,
        `INSERT INTO conductores
           (id, company_id, usuario_id, nombre, licencia, telefono, activo)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${COLUMNAS_CONDUCTOR}`,
        [
          conductor.id,
          conductor.companyId,
          conductor.usuarioVinculadoId,
          conductor.nombreConductor,
          conductor.numeroLicencia,
          conductor.telefonoContacto,
          conductor.estaActivo,
        ],
      );
      return aConductor(filas[0]);
    } catch (error) {
      if (esViolacionUnica(error, 'conductores_compania_licencia_unica')) {
        throw new LicenciaConductorDuplicada();
      }
      throw error;
    }
  }

  async actualizar(conductor: Conductor): Promise<Conductor | null> {
    try {
      const filas = await this.base.conContexto<FilaConductor>(
        conductor.companyId,
        `UPDATE conductores
            SET nombre = $3,
                licencia = $4,
                telefono = $5,
                usuario_id = $6,
                activo = $7,
                actualizado_en = now()
          WHERE company_id = $1 AND id = $2
          RETURNING ${COLUMNAS_CONDUCTOR}`,
        [
          conductor.companyId,
          conductor.id,
          conductor.nombreConductor,
          conductor.numeroLicencia,
          conductor.telefonoContacto,
          conductor.usuarioVinculadoId,
          conductor.estaActivo,
        ],
      );
      return filas.length > 0 ? aConductor(filas[0]) : null;
    } catch (error) {
      if (esViolacionUnica(error, 'conductores_compania_licencia_unica')) {
        throw new LicenciaConductorDuplicada();
      }
      throw error;
    }
  }

  async listarAsignaciones(
    companyId: string,
    conductorId: string,
  ): Promise<AsignacionConductor[]> {
    const filas = await this.base.conContexto<FilaAsignacion>(
      companyId,
      `SELECT ${COLUMNAS_ASIGNACION}
         FROM asignaciones_conductor
        WHERE company_id = $1 AND conductor_id = $2
        ORDER BY fecha_hora_inicio ASC`,
      [companyId, conductorId],
    );
    return filas.map(aAsignacion);
  }

  async buscarAsignacionPorViaje(
    companyId: string,
    viajeId: string,
  ): Promise<AsignacionConductor | null> {
    const filas = await this.base.conContexto<FilaAsignacion>(
      companyId,
      `SELECT ${COLUMNAS_ASIGNACION}
         FROM asignaciones_conductor
        WHERE company_id = $1 AND viaje_id = $2`,
      [companyId, viajeId],
    );
    return filas.length > 0 ? aAsignacion(filas[0]) : null;
  }

  async existeCruceConductor(
    companyId: string,
    conductorId: string,
    inicio: Date,
    fin: Date,
    excluirViajeId?: string,
  ): Promise<boolean> {
    const sql = excluirViajeId
      ? `SELECT EXISTS (
           SELECT 1 FROM asignaciones_conductor
            WHERE company_id = $1 AND conductor_id = $2
              AND fecha_hora_inicio < $4 AND fecha_hora_fin > $3
              AND viaje_id <> $5
         ) AS existe`
      : `SELECT EXISTS (
           SELECT 1 FROM asignaciones_conductor
            WHERE company_id = $1 AND conductor_id = $2
              AND fecha_hora_inicio < $4 AND fecha_hora_fin > $3
         ) AS existe`;
    const parametros = excluirViajeId
      ? [companyId, conductorId, inicio.toISOString(), fin.toISOString(), excluirViajeId]
      : [companyId, conductorId, inicio.toISOString(), fin.toISOString()];
    const filas = await this.base.conContexto<{ existe: boolean }>(
      companyId,
      sql,
      parametros,
    );
    return filas[0]?.existe === true;
  }

  async existeCruceBus(
    companyId: string,
    busId: string,
    inicio: Date,
    fin: Date,
    excluirViajeId?: string,
  ): Promise<boolean> {
    const sql = excluirViajeId
      ? `SELECT EXISTS (
           SELECT 1 FROM asignaciones_conductor
            WHERE company_id = $1 AND bus_id = $2
              AND fecha_hora_inicio < $4 AND fecha_hora_fin > $3
              AND viaje_id <> $5
         ) AS existe`
      : `SELECT EXISTS (
           SELECT 1 FROM asignaciones_conductor
            WHERE company_id = $1 AND bus_id = $2
              AND fecha_hora_inicio < $4 AND fecha_hora_fin > $3
         ) AS existe`;
    const parametros = excluirViajeId
      ? [companyId, busId, inicio.toISOString(), fin.toISOString(), excluirViajeId]
      : [companyId, busId, inicio.toISOString(), fin.toISOString()];
    const filas = await this.base.conContexto<{ existe: boolean }>(
      companyId,
      sql,
      parametros,
    );
    return filas[0]?.existe === true;
  }

  async guardarAsignacion(
    asignacion: AsignacionConductor,
  ): Promise<AsignacionConductor> {
    let filas: FilaAsignacion[];
    try {
      filas = await this.base.conContexto<FilaAsignacion>(
        asignacion.companyId,
        `WITH candado AS (
           SELECT
             pg_advisory_xact_lock(hashtext($2::text || ':cond:' || $4::text)),
             pg_advisory_xact_lock(hashtext($2::text || ':bus:' || $5::text))
         ),
         insertada AS (
           INSERT INTO asignaciones_conductor
             (id, company_id, viaje_id, conductor_id, bus_id, fecha_hora_inicio, fecha_hora_fin)
           SELECT $1, $2, $3, $4, $5, $6, $7
           FROM candado
           WHERE NOT EXISTS (
             SELECT 1 FROM asignaciones_conductor
              WHERE company_id = $2 AND viaje_id = $3
           )
             AND NOT EXISTS (
             SELECT 1 FROM asignaciones_conductor
              WHERE company_id = $2 AND conductor_id = $4
                AND fecha_hora_inicio < $7 AND fecha_hora_fin > $6
           )
             AND NOT EXISTS (
             SELECT 1 FROM asignaciones_conductor
              WHERE company_id = $2 AND bus_id = $5
                AND fecha_hora_inicio < $7 AND fecha_hora_fin > $6
           )
           RETURNING ${COLUMNAS_ASIGNACION}
         )
         SELECT * FROM insertada`,
        [
          asignacion.id,
          asignacion.companyId,
          asignacion.viajeId,
          asignacion.conductorId,
          asignacion.busId,
          asignacion.fechaHoraInicio.toISOString(),
          asignacion.fechaHoraFin.toISOString(),
        ],
      );
    } catch (error) {
      if (esViolacionUnica(error, 'asignaciones_viaje_unico')) {
        throw new ViajeYaAsignado();
      }
      throw error;
    }

    if (filas.length > 0) {
      return aAsignacion(filas[0]);
    }
    if (
      await this.buscarAsignacionPorViaje(asignacion.companyId, asignacion.viajeId)
    ) {
      throw new ViajeYaAsignado();
    }
    if (
      await this.existeCruceConductor(
        asignacion.companyId,
        asignacion.conductorId,
        asignacion.fechaHoraInicio,
        asignacion.fechaHoraFin,
      )
    ) {
      throw new ConductorConViajeCruzado();
    }
    throw new BusConViajeCruzado();
  }

  async eliminarAsignacionPorViaje(
    companyId: string,
    conductorId: string,
    viajeId: string,
  ): Promise<boolean> {
    const filas = await this.base.conContexto<{ id: string }>(
      companyId,
      `DELETE FROM asignaciones_conductor
        WHERE company_id = $1 AND conductor_id = $2 AND viaje_id = $3
        RETURNING id`,
      [companyId, conductorId, viajeId],
    );
    return filas.length > 0;
  }
}
