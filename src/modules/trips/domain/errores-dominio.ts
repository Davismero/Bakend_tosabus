/** Errores de dominio del módulo trips (T-12, RF-34). */

export class ErrorDominioViaje extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioViaje';
  }
}
