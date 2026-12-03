/** Errores de dominio del módulo bookings (T-15, T-17, T-20, RF-11, RF-17). */

export class ErrorDominioBoleto extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioBoleto';
  }
}
