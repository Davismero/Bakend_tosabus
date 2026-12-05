export interface TokenRecuperacion {
  id: string;
  companyId: string;
  usuarioId: string;
  hashToken: string;
  expiraEn: Date;
  usadoEn?: Date;
}

/**
 * Puerto para tokens de recuperación de contraseña por correo (T-39, RF-03, RF-40).
 */
export interface RecuperacionRepository {
  guardarToken(token: TokenRecuperacion): Promise<void>;
  buscarTokenValido(
    hashToken: string,
    companyId: string,
    ahora: Date,
  ): Promise<TokenRecuperacion | null>;
  marcarUsado(id: string, companyId: string, usadoEn: Date): Promise<void>;
}
