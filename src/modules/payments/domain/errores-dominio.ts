/** Error de invariante de dominio del módulo payments (T-28, RF-17, RF-22). */
export class ErrorDominioPago extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioPago';
  }
}
