/** Error de invariante de dominio del módulo notifications (T-34, RF-29). */
export class ErrorDominioNotificacion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioNotificacion';
  }
}
