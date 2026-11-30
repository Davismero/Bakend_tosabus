/** Errores de caso de uso, independientes del framework HTTP. */

export class CorreoYaRegistrado extends Error {
  constructor(correo: string) {
    super(`Ya existe una cuenta con el correo ${correo} en esta compañía`);
    this.name = 'CorreoYaRegistrado';
  }
}
