/** Error de regla de negocio en el dominio de flota (T-10, RF-32). */
export class ErrorDominioBus extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioBus';
  }
}
