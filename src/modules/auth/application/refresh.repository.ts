/**
 * Puerto de salida para persistir los refresh tokens (T-05, RF-02).
 * Implementación PostgreSQL con RLS por compañía (RF-40). El dominio no conoce
 * `pg` ni NestJS. Sólo se guarda el `jti` o un hash del token, nunca el token en
 * texto plano ni datos de tarjeta (RF-22).
 */
export interface RefreshRepository {
  guardar(datos: {
    id: string;
    usuarioId: string;
    companyId: string;
    jti: string;
    expiradoEn: Date;
  }): Promise<void>;

  /** Devuelve el registro vigente y no revocado, o null. */
  buscarVigente(jti: string, companyId: string): Promise<RegistroRefresh | null>;

  /** Revoca el refresh token. Idempotente: revocar dos veces no es error. */
  revocar(jti: string, companyId: string): Promise<void>;
}

export interface RegistroRefresh {
  id: string;
  usuarioId: string;
  companyId: string;
  jti: string;
  expiradoEn: Date;
  revocado: boolean;
}
