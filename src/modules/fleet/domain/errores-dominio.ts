/** Errores de dominio del módulo fleet (T-10, T-11, RF-32, RF-33). */

export class ErrorDominioBus extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioBus';
  }
}

export class ErrorDominioConductor extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioConductor';
  }
}
