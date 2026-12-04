import { DatabasePort } from '../../companies/infrastructure/database';
import {
  RecuperacionRepository,
  TokenRecuperacion,
} from '../application/recuperacion.repository';

interface FilaTokenRecuperacion {
  id: string;
  company_id: string;
  usuario_id: string;
  hash_token: string;
  expira_en: Date | string;
  usado_en: Date | string | null;
}

/**
 * Adaptador PostgreSQL de tokens de recuperación de contraseña con RLS (T-39, RF-03, RF-40).
 */
export class PostgresRecuperacionRepository implements RecuperacionRepository {
  constructor(private readonly base: DatabasePort) {}

  async guardarToken(token: TokenRecuperacion): Promise<void> {
    await this.base.enCompania(token.companyId, (tx) =>
      tx.consulta(
        `INSERT INTO tokens_recuperacion
           (id, company_id, usuario_id, hash_token, expira_en)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          token.id,
          token.companyId,
          token.usuarioId,
          token.hashToken,
          token.expiraEn,
        ],
      ),
    );
  }

  async buscarTokenValido(
    hashToken: string,
    companyId: string,
    ahora: Date,
  ): Promise<TokenRecuperacion | null> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaTokenRecuperacion>(
        `SELECT id, company_id, usuario_id, hash_token, expira_en, usado_en
           FROM tokens_recuperacion
          WHERE company_id = $1
            AND hash_token = $2
            AND usado_en IS NULL
            AND expira_en > $3`,
        [companyId, hashToken, ahora],
      ),
    );
    const fila = res.filas[0];
    if (!fila) return null;
    return {
      id: fila.id,
      companyId: fila.company_id,
      usuarioId: fila.usuario_id,
      hashToken: fila.hash_token,
      expiraEn: new Date(fila.expira_en),
      usadoEn: fila.usado_en ? new Date(fila.usado_en) : undefined,
    };
  }

  async marcarUsado(
    id: string,
    companyId: string,
    usadoEn: Date,
  ): Promise<void> {
    await this.base.enCompania(companyId, (tx) =>
      tx.consulta(
        `UPDATE tokens_recuperacion
            SET usado_en = $3
          WHERE company_id = $1 AND id = $2`,
        [companyId, id, usadoEn],
      ),
    );
  }
}
