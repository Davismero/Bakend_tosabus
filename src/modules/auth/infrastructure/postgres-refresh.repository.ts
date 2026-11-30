import { DatabasePort } from '../../companies/infrastructure/database';
import {
  RefreshRepository,
  RegistroRefresh,
} from '../application/refresh.repository';

interface FilaRefresh {
  id: string;
  usuario_id: string;
  company_id: string;
  jti: string;
  expirado_en: Date;
  revocado: boolean;
}

/**
 * Adaptador PostgreSQL del repositorio de refresh tokens (T-05, RF-02).
 * Sólo persiste el `jti`, nunca el token en texto plano ni datos de tarjeta
 * (RF-22). Todas las consultas usan `DatabasePort.conContexto` (RLS por
 * compañía, RF-40) y llevan además el filtro `company_id` del token (RF-40).
 */
export class PostgresRefreshRepository implements RefreshRepository {
  constructor(private readonly baseDeDatos: DatabasePort) {}

  async guardar(datos: {
    id: string;
    usuarioId: string;
    companyId: string;
    jti: string;
    expiradoEn: Date;
  }): Promise<void> {
    await this.baseDeDatos.conContexto(
      datos.companyId,
      `INSERT INTO refresh_tokens
         (id, usuario_id, company_id, jti, expirado_en, revocado)
       VALUES ($1, $2, $3, $4, $5, false)
       ON CONFLICT (jti) DO NOTHING`,
      [
        datos.id,
        datos.usuarioId,
        datos.companyId,
        datos.jti,
        datos.expiradoEn,
      ],
    );
  }

  async buscarVigente(
    jti: string,
    companyId: string,
  ): Promise<RegistroRefresh | null> {
    const filas = await this.baseDeDatos.conContexto<FilaRefresh>(
      companyId,
      `SELECT id, usuario_id, company_id, jti, expirado_en, revocado
         FROM refresh_tokens
        WHERE jti = $1 AND company_id = $2 AND revocado = false`,
      [jti, companyId],
    );
    return filas.length > 0 ? aDominio(filas[0]) : null;
  }

  async revocar(jti: string, companyId: string): Promise<void> {
    await this.baseDeDatos.conContexto(
      companyId,
      `UPDATE refresh_tokens
          SET revocado = true
        WHERE jti = $1 AND company_id = $2`,
      [jti, companyId],
    );
  }
}

function aDominio(fila: FilaRefresh): RegistroRefresh {
  return {
    id: fila.id,
    usuarioId: fila.usuario_id,
    companyId: fila.company_id,
    jti: fila.jti,
    expiradoEn: fila.expirado_en,
    revocado: fila.revocado,
  };
}
