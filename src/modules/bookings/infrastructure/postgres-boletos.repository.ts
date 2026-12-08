import { DatabasePort } from '../../companies/infrastructure/database';
import { AsientoOcupado } from '../application/errores-aplicacion';
import { Boleto, EstadoBoleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';

interface FilaBoleto {
  id: string;
  company_id: string;
  viaje_id: string;
  pasajero_id: string;
  numero_asiento: number;
  estado: string;
  codigo_qr?: string;
  fecha_uso?: Date | string;
  creado_en: Date | string;
  expira_en?: Date | string | null;
}

const COLUMNAS_BOLETO =
  'id, company_id, viaje_id, pasajero_id, numero_asiento, estado, codigo_qr, fecha_uso, creado_en, expira_en';

function aBoleto(fila: FilaBoleto): Boleto {
  return Boleto.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    viajeId: fila.viaje_id,
    pasajeroId: fila.pasajero_id,
    numeroAsiento: fila.numero_asiento,
    estado: fila.estado as EstadoBoleto,
    codigoQR: fila.codigo_qr,
    fechaUso:
      fila.fecha_uso instanceof Date
        ? fila.fecha_uso
        : fila.fecha_uso
          ? new Date(fila.fecha_uso)
          : undefined,
    creadoEn:
      fila.creado_en instanceof Date ? fila.creado_en : new Date(fila.creado_en),
    expiraEn: fila.expira_en
      ? fila.expira_en instanceof Date
        ? fila.expira_en
        : new Date(fila.expira_en)
      : undefined,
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
 * Adaptador de salida PostgreSQL del repositorio de boletos (T-15, T-17, T-20).
 * Usa `DatabasePort.conContexto` de T-03 para fijar `app.company_id` y RLS,
 * además del filtro explícito por `company_id` (RF-40).
 */
export class PostgresBoletoRepository implements BoletoRepository {
  constructor(private readonly base: DatabasePort) {}

  async listar(
    companyId: string,
    filtros?: { estado?: string; pasajeroId?: string; viajeId?: string },
  ): Promise<Boleto[]> {
    const condiciones: string[] = ['company_id = $1'];
    const parametros: unknown[] = [companyId];
    let parametroIdx = 2;

    if (filtros?.estado) {
      condiciones.push(`estado = $${parametroIdx}`);
      parametros.push(filtros.estado);
      parametroIdx++;
    }
    if (filtros?.pasajeroId) {
      condiciones.push(`pasajero_id = $${parametroIdx}`);
      parametros.push(filtros.pasajeroId);
      parametroIdx++;
    }
    if (filtros?.viajeId) {
      condiciones.push(`viaje_id = $${parametroIdx}`);
      parametros.push(filtros.viajeId);
      parametroIdx++;
    }

    const filas = await this.base.conContexto<FilaBoleto>(
      companyId,
      `SELECT ${COLUMNAS_BOLETO}
         FROM boletos
        WHERE ${condiciones.join(' AND ')}
         ORDER BY creado_en DESC`,
      parametros,
    );
    return filas.map(aBoleto);
  }

  async buscarPorId(companyId: string, id: string): Promise<Boleto | null> {
    const filas = await this.base.conContexto<FilaBoleto>(
      companyId,
      `SELECT ${COLUMNAS_BOLETO}
         FROM boletos
        WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    return filas.length > 0 ? aBoleto(filas[0]) : null;
  }

  async buscarPorCodigoQR(codigoQR: string): Promise<Boleto | null> {
    // Buscar por código QR requiere deshabilitar el filtro de compañía temporalmente
    // ya que el conductor no conoce el companyId del boleto
    const filas = await this.base.sinContexto<FilaBoleto>(
      `SELECT ${COLUMNAS_BOLETO}
         FROM boletos
        WHERE codigo_qr = $1`,
      [codigoQR],
    );
    return filas.length > 0 ? aBoleto(filas[0]) : null;
  }

  async existeAsientoOcupado(
    companyId: string,
    viajeId: string,
    numeroAsiento: number,
    excluirBoletoId?: string,
  ): Promise<boolean> {
    const condicionActivo = `estado NOT IN ('cancelado', 'expirado')
            AND (estado <> 'reservado' OR expira_en IS NULL OR expira_en > now())`;
    const sql = excluirBoletoId
      ? `SELECT EXISTS (
           SELECT 1 FROM boletos
            WHERE company_id = $1 AND viaje_id = $2 AND numero_asiento = $3 AND id <> $4
              AND ${condicionActivo}
         ) AS existe`
      : `SELECT EXISTS (
           SELECT 1 FROM boletos
            WHERE company_id = $1 AND viaje_id = $2 AND numero_asiento = $3
              AND ${condicionActivo}
         ) AS existe`;
    const parametros = excluirBoletoId
      ? [companyId, viajeId, numeroAsiento, excluirBoletoId]
      : [companyId, viajeId, numeroAsiento];
    const filas = await this.base.conContexto<{ existe: boolean }>(
      companyId,
      sql,
      parametros,
    );
    return filas[0]?.existe === true;
  }

  async guardar(boleto: Boleto): Promise<Boleto> {
    try {
      const filas = await this.base.conContexto<FilaBoleto>(
        boleto.companyId,
        `INSERT INTO boletos
           (id, company_id, viaje_id, pasajero_id, numero_asiento, estado, codigo_qr, fecha_uso, creado_en, expira_en)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING ${COLUMNAS_BOLETO}`,
        [
          boleto.id,
          boleto.companyId,
          boleto.viajeId,
          boleto.pasajeroId,
          boleto.getNumeroAsiento,
          boleto.getEstado,
          boleto.getCodigoQR,
          boleto.getFechaUso
            ? boleto.getFechaUso.toISOString()
            : null,
          boleto.creadoEn.toISOString(),
          boleto.getExpiraEn ? boleto.getExpiraEn.toISOString() : null,
        ],
      );
      return aBoleto(filas[0]);
    } catch (error) {
      if (esViolacionUnica(error, 'boletos_asiento_activo_key')) {
        throw new AsientoOcupado();
      }
      throw error;
    }
  }

  async actualizar(boleto: Boleto): Promise<Boleto | null> {
    try {
      const filas = await this.base.conContexto<FilaBoleto>(
        boleto.companyId,
        `UPDATE boletos
            SET viaje_id = $3,
                pasajero_id = $4,
                numero_asiento = $5,
                estado = $6,
                codigo_qr = $7,
                fecha_uso = $8,
                expira_en = $9
          WHERE company_id = $1 AND id = $2
          RETURNING ${COLUMNAS_BOLETO}`,
        [
          boleto.companyId,
          boleto.id,
          boleto.viajeId,
          boleto.pasajeroId,
          boleto.getNumeroAsiento,
          boleto.getEstado,
          boleto.getCodigoQR,
          boleto.getFechaUso
            ? boleto.getFechaUso.toISOString()
            : null,
          boleto.getExpiraEn ? boleto.getExpiraEn.toISOString() : null,
        ],
      );
      return filas.length > 0 ? aBoleto(filas[0]) : null;
    } catch (error) {
      if (esViolacionUnica(error, 'boletos_asiento_activo_key')) {
        throw new AsientoOcupado();
      }
      throw error;
    }
  }

  async listarReservadasVencidas(companyId: string, ahora: Date): Promise<Boleto[]> {
    const filas = await this.base.conContexto<FilaBoleto>(
      companyId,
      `SELECT ${COLUMNAS_BOLETO}
         FROM boletos
        WHERE company_id = $1
          AND estado = 'reservado'
          AND expira_en IS NOT NULL
          AND expira_en <= $2
        ORDER BY expira_en ASC`,
      [companyId, ahora.toISOString()],
    );
    return filas.map(aBoleto);
  }

  async eliminarDeHistorial(companyId: string, id: string): Promise<boolean> {
    const filas = await this.base.conContexto<{ id: string }>(
      companyId,
      `DELETE FROM boletos
        WHERE company_id = $1
          AND id = $2
          AND estado IN ('cancelado', 'usado', 'expirado')
        RETURNING id`,
      [companyId, id],
    );
    return filas.length > 0;
  }
}
