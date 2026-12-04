import { DatabasePort } from '../../companies/infrastructure/database';
import {
  EstadoEnvioNotificacion,
  Notificacion,
  TipoNotificacion,
} from '../domain/notificacion.entity';
import { NotificacionRepository } from '../domain/notificacion.repository';

interface FilaNotificacion {
  id: string;
  company_id: string;
  usuario_id: string;
  tipo: TipoNotificacion;
  titulo: string;
  cuerpo: string;
  estado: EstadoEnvioNotificacion;
  referencia_id: string | null;
  leida: boolean;
  creado_en: Date | string;
  enviado_en: Date | string | null;
}

interface FilaToken {
  token_fcm: string;
}

function aEntidad(fila: FilaNotificacion): Notificacion {
  return Notificacion.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    usuarioId: fila.usuario_id,
    tipo: fila.tipo,
    titulo: fila.titulo,
    cuerpo: fila.cuerpo,
    estado: fila.estado,
    referenciaId: fila.referencia_id ?? undefined,
    leida: fila.leida,
    creadoEn: new Date(fila.creado_en),
    enviadoEn: fila.enviado_en ? new Date(fila.enviado_en) : undefined,
  });
}

/**
 * Adaptador PostgreSQL de notificaciones y tokens FCM con RLS (T-34, RF-29, RF-40).
 */
export class PostgresNotificacionRepository implements NotificacionRepository {
  constructor(private readonly base: DatabasePort) {}

  async guardar(notificacion: Notificacion): Promise<Notificacion> {
    const res = await this.base.enCompania(notificacion.companyId, (tx) =>
      tx.consulta<FilaNotificacion>(
        `INSERT INTO notificaciones (
           id, company_id, usuario_id, tipo, titulo, cuerpo, estado,
           referencia_id, leida, creado_en, enviado_en
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, company_id, usuario_id, tipo, titulo, cuerpo, estado,
                   referencia_id, leida, creado_en, enviado_en`,
        [
          notificacion.id,
          notificacion.companyId,
          notificacion.usuarioId,
          notificacion.tipo,
          notificacion.titulo,
          notificacion.cuerpo,
          notificacion.estadoEnvio,
          notificacion.referenciaId ?? null,
          notificacion.estaLeida,
          notificacion.creadoEn,
          notificacion.fechaEnvio ?? null,
        ],
      ),
    );
    return aEntidad(res.filas[0]);
  }

  async actualizar(notificacion: Notificacion): Promise<Notificacion | null> {
    const res = await this.base.enCompania(notificacion.companyId, (tx) =>
      tx.consulta<FilaNotificacion>(
        `UPDATE notificaciones
         SET estado = $3,
             leida = $4,
             enviado_en = $5
         WHERE company_id = $1 AND id = $2
         RETURNING id, company_id, usuario_id, tipo, titulo, cuerpo, estado,
                   referencia_id, leida, creado_en, enviado_en`,
        [
          notificacion.companyId,
          notificacion.id,
          notificacion.estadoEnvio,
          notificacion.estaLeida,
          notificacion.fechaEnvio ?? null,
        ],
      ),
    );
    return res.filas[0] ? aEntidad(res.filas[0]) : null;
  }

  async listarPorUsuario(
    companyId: string,
    usuarioId: string,
  ): Promise<Notificacion[]> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaNotificacion>(
        `SELECT id, company_id, usuario_id, tipo, titulo, cuerpo, estado,
                referencia_id, leida, creado_en, enviado_en
         FROM notificaciones
         WHERE company_id = $1 AND usuario_id = $2
         ORDER BY creado_en DESC
         LIMIT 100`,
        [companyId, usuarioId],
      ),
    );
    return res.filas.map(aEntidad);
  }

  async guardarTokenDispositivo(
    companyId: string,
    usuarioId: string,
    tokenFcm: string,
    plataforma: string,
  ): Promise<void> {
    await this.base.enCompania(companyId, (tx) =>
      tx.consulta(
        `INSERT INTO tokens_dispositivo (company_id, usuario_id, token_fcm, plataforma)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (company_id, token_fcm)
         DO UPDATE SET usuario_id = EXCLUDED.usuario_id,
                       plataforma = EXCLUDED.plataforma,
                       actualizado_en = now()`,
        [companyId, usuarioId, tokenFcm, plataforma],
      ),
    );
  }

  async obtenerTokensPorUsuario(
    companyId: string,
    usuarioId: string,
  ): Promise<string[]> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaToken>(
        `SELECT token_fcm
         FROM tokens_dispositivo
         WHERE company_id = $1 AND usuario_id = $2`,
        [companyId, usuarioId],
      ),
    );
    return res.filas.map((f) => f.token_fcm);
  }
}
