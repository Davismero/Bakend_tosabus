/** Errores de caso de uso, independientes del framework HTTP. */

export class CorreoYaRegistrado extends Error {
  constructor(correo: string) {
    super(`Ya existe una cuenta con el correo ${correo} en esta compañía`);
    this.name = 'CorreoYaRegistrado';
  }
}

/** Credenciales incorrectas o usuario inactivo (T-05, RF-02). */
export class CredencialesInvalidas extends Error {
  constructor() {
    super('Correo electrónico o contraseña incorrectos');
    this.name = 'CredencialesInvalidas';
  }
}

/** Token ausente, manipulado, expirado o del tipo equivocado (T-05, RF-02). */
export class TokenInvalido extends Error {
  constructor(mensaje = 'Token inválido o expirado') {
    super(mensaje);
    this.name = 'TokenInvalido';
  }
}

/** El refresh token no existe, fue revocado o pertenece a otra compañía. */
export class RefreshInvalido extends Error {
  constructor() {
    super('La sesión ya no es válida. Inicie sesión nuevamente');
    this.name = 'RefreshInvalido';
  }
}
