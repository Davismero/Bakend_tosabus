/** Errores de dominio del módulo bookings (T-15, T-17, T-20, RF-10, RF-13, RF-16). */

export class ErrorDominioBoleto extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioBoleto';
  }
}
