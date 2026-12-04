import { DatabasePort } from '../../companies/infrastructure/database';
import { EstadoPago, Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';

interface FilaPago {
  id: string;
  company_id: string;
  boleto_id: string;
  pasajero_id: string;
  monto: string | number;
  moneda: string;
  estado: EstadoPago;
  proveedor: string;
  referencia_externa: string;
  clave_idempotencia: string;
  motivo_fallo: string | null;
  creado_en: Date | string;
  actualizado_en: Date | string;
}

function aEntidad(fila: FilaPago): Pago {
  return Pago.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    boletoId: fila.boleto_id,
    pasajeroId: fila.pasajero_id,
    monto: Number(fila.monto),
    moneda: fila.moneda,
    estado: fila.estado,
    proveedor: fila.proveedor,
    referenciaExterna: fila.referencia_externa,
    claveIdempotencia: fila.clave_idempotencia,
    motivoFallo: fila.motivo_fallo ?? undefined,
    creadoEn: new Date(fila.creado_en),
    actualizadoEn: new Date(fila.actualizado_en),
  });
}

/**
 * Adaptador PostgreSQL de pagos con aislamiento multi-compañía y RLS (T-28, RF-40).
 */
export class PostgresPagoRepository implements PagoRepository {
  constructor(private readonly base: DatabasePort) {}

  async buscarPorId(companyId: string, id: string): Promise<Pago | null> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaPago>(
        `SELECT id, company_id, boleto_id, pasajero_id, monto, moneda, estado,
                proveedor, referencia_externa, clave_idempotencia, motivo_fallo,
                creado_en, actualizado_en
         FROM pagos
         WHERE company_id = $1 AND id = $2`,
        [companyId, id],
      ),
    );
    return res.filas[0] ? aEntidad(res.filas[0]) : null;
  }

  async buscarPorIdempotencia(
    companyId: string,
    claveIdempotencia: string,
  ): Promise<Pago | null> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaPago>(
        `SELECT id, company_id, boleto_id, pasajero_id, monto, moneda, estado,
                proveedor, referencia_externa, clave_idempotencia, motivo_fallo,
                creado_en, actualizado_en
         FROM pagos
         WHERE company_id = $1 AND clave_idempotencia = $2`,
        [companyId, claveIdempotencia],
      ),
    );
    return res.filas[0] ? aEntidad(res.filas[0]) : null;
  }

  async buscarPorReferenciaExterna(
    companyId: string,
    referenciaExterna: string,
  ): Promise<Pago | null> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaPago>(
        `SELECT id, company_id, boleto_id, pasajero_id, monto, moneda, estado,
                proveedor, referencia_externa, clave_idempotencia, motivo_fallo,
                creado_en, actualizado_en
         FROM pagos
         WHERE company_id = $1 AND referencia_externa = $2`,
        [companyId, referenciaExterna],
      ),
    );
    return res.filas[0] ? aEntidad(res.filas[0]) : null;
  }

  async buscarPorBoleto(companyId: string, boletoId: string): Promise<Pago[]> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaPago>(
        `SELECT id, company_id, boleto_id, pasajero_id, monto, moneda, estado,
                proveedor, referencia_externa, clave_idempotencia, motivo_fallo,
                creado_en, actualizado_en
         FROM pagos
         WHERE company_id = $1 AND boleto_id = $2
         ORDER BY creado_en DESC`,
        [companyId, boletoId],
      ),
    );
    return res.filas.map(aEntidad);
  }

  async guardar(pago: Pago): Promise<Pago> {
    const res = await this.base.enCompania(pago.companyId, (tx) =>
      tx.consulta<FilaPago>(
        `INSERT INTO pagos (
           id, company_id, boleto_id, pasajero_id, monto, moneda, estado,
           proveedor, referencia_externa, clave_idempotencia, motivo_fallo,
           creado_en, actualizado_en
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING id, company_id, boleto_id, pasajero_id, monto, moneda, estado,
                   proveedor, referencia_externa, clave_idempotencia, motivo_fallo,
                   creado_en, actualizado_en`,
        [
          pago.id,
          pago.companyId,
          pago.boletoId,
          pago.pasajeroId,
          pago.monto,
          pago.moneda,
          pago.estadoActual,
          pago.proveedor,
          pago.referenciaPasarela,
          pago.claveIdempotencia,
          pago.motivoRechazo ?? null,
          pago.creadoEn,
          pago.fechaActualizacion,
        ],
      ),
    );
    return aEntidad(res.filas[0]);
  }

  async actualizar(pago: Pago): Promise<Pago | null> {
    const res = await this.base.enCompania(pago.companyId, (tx) =>
      tx.consulta<FilaPago>(
        `UPDATE pagos
         SET estado = $3,
             referencia_externa = $4,
             motivo_fallo = $5,
             actualizado_en = $6
         WHERE company_id = $1 AND id = $2
         RETURNING id, company_id, boleto_id, pasajero_id, monto, moneda, estado,
                   proveedor, referencia_externa, clave_idempotencia, motivo_fallo,
                   creado_en, actualizado_en`,
        [
          pago.companyId,
          pago.id,
          pago.estadoActual,
          pago.referenciaPasarela,
          pago.motivoRechazo ?? null,
          pago.fechaActualizacion,
        ],
      ),
    );
    return res.filas[0] ? aEntidad(res.filas[0]) : null;
  }
}
